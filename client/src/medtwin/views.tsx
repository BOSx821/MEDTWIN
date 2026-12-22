import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertCircle, ArrowDownLeft, ArrowUpLeft, BookOpen, CalendarDays,
  Check, CheckCircle2, ChevronLeft, CircleHelp, Clock3, FileText, HeartPulse,
  Info, MessageCircle, Moon, Pause, Play, Plus, RotateCcw, Search, ShieldAlert,
  ShieldCheck, Stethoscope, Thermometer, TrendingUp, UserRound, X,
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { classifySignal, formatSigned, metricStats, patientIsolationScore, robustZScore, scoreDataConfidence } from "./analysis";
import { displayDate, displayTime, getPatient, getPatients, latestReading, METRICS } from "./data";
import type { ContextEvent, ContextTag, MetricKey, SyntheticPatient } from "./data";
import type { AlertActionRecord } from "./demoState";
import { localeFor } from "./i18n";

export type Navigate = (path: string) => void;

const dateTime = (value: string) => new Intl.DateTimeFormat(localeFor(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const heartIcon = <HeartPulse size={19} aria-hidden="true" />;
const demoLabel = <span className="demo-pill"><span className="demo-dot" /> بيانات تجريبية</span>;

function metricZ(patient: SyntheticPatient, metric: MetricKey): number | null {
  return robustZScore(latestReading(patient).values[metric], metricStats(patient, metric));
}

export function getPatientAlert(patient: SyntheticPatient) {
  const z = metricZ(patient, "heartRate");
  const classification = classifySignal(z, scoreDataConfidence(patient).score);
  if (classification !== "review" && classification !== "urgent") return null;
  const reading = latestReading(patient);
  return {
    id: `alert-${patient.id}-heart-rate`,
    patientId: patient.id,
    metric: "heartRate" as const,
    value: reading.values.heartRate,
    baseline: metricStats(patient, "heartRate").median,
    mad: metricStats(patient, "heartRate").mad,
    z,
    forest: patientIsolationScore(patient, reading.values),
    at: reading.at,
    level: classification === "urgent" ? "تغير شديد — تحقق فوري" : "تغير يحتاج مراجعة",
    severe: classification === "urgent",
  };
}

function displayNumber(value: number, digits = 0) {
  return new Intl.NumberFormat(localeFor(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <div className="heading-action">{action}</div>}</div>;
}

function ConfidenceBadge({ patient, expanded = false }: { patient: SyntheticPatient; expanded?: boolean }) {
  const confidence = scoreDataConfidence(patient);
  const status = confidence.score >= 90 ? "high" : confidence.score >= 70 ? "medium" : "low";
  return <div className={`confidence confidence-${status}`} title={confidence.note}>
    <ShieldCheck size={16} aria-hidden="true" />
    <span>ثقة البيانات: {confidence.label} · {confidence.score}%</span>
    {expanded && <small>{confidence.note} · تغطية عامة {confidence.coverage}%</small>}
  </div>;
}

function PatientAvatar({ patient, size = "normal" }: { patient: SyntheticPatient; size?: "normal" | "large" }) {
  return <div className={`patient-avatar avatar-${size}`} aria-hidden="true">{patient.initials}</div>;
}

function StatCard({ label, value, hint, icon, accent = "blue" }: { label: string; value: string; hint: string; icon: React.ReactNode; accent?: string }) {
  return <article className={`stat-card stat-${accent}`}><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong>{value}</strong><small>{hint}</small></article>;
}

function PatientStatus({ patient, actions }: { patient: SyntheticPatient; actions: AlertActionRecord[] }) {
  const alert = getPatientAlert(patient);
  const action = alert && actions.find((item) => item.alertId === alert.id);
  if (action?.action === "acknowledged") return <span className="status-pill status-ack"><CheckCircle2 size={14} /> تمت المراجعة</span>;
  if (action?.action === "dismissed") return <span className="status-pill status-muted">تم الإغلاق · {action.reason}</span>;
  if (alert?.severe) return <span className="status-pill status-urgent"><ShieldAlert size={14} /> مراجعة عاجلة</span>;
  if (alert) return <span className="status-pill status-review"><AlertCircle size={14} /> تحتاج مراجعة</span>;
  return <span className="status-pill status-stable"><CheckCircle2 size={14} /> مستقر ضمن مرجعه</span>;
}

export function OverviewView({ navigate, actions }: { navigate: Navigate; actions: AlertActionRecord[] }) {
  const [query, setQuery] = useState("");
  const patients = getPatients();
  const filtered = patients.filter((patient) => patient.name.includes(query) || patient.summary.includes(query));
  const openAlerts = patients.filter((patient) => getPatientAlert(patient) && !actions.some((action) => action.alertId === getPatientAlert(patient)?.id)).length;
  const meanQuality = Math.round(patients.reduce((total, patient) => total + scoreDataConfidence(patient).score, 0) / patients.length);
  const trend = getPatient("ahmed-ben-salem")!;
  const chart = trend.readings.slice(-8).map((reading) => ({
    label: displayDate(reading.at, { day: "numeric", month: "short" }),
    value: reading.values.heartRate,
  }));

  return <div className="page-content">
    <PageHeading eyebrow="مركز المتابعة" title="نظرة عامة" description="تابع التغيرات عن المرجع الشخصي لكل مريض، مع إظهار جودة القياسات وسياقها." action={demoLabel} />
    <div className="stat-grid">
      <StatCard label="مرضى تحت المتابعة" value={displayNumber(patients.length)} hint="كل السجلات اصطناعية" icon={<UserRound size={18} />} />
      <StatCard label="تنبيهات مفتوحة" value={displayNumber(openAlerts)} hint="إشارات تحتاج مراجعة بشرية" icon={<AlertCircle size={18} />} accent="amber" />
      <StatCard label="متوسط جودة البيانات" value={`${displayNumber(meanQuality)}٪`} hint="مقياس تغطية وجودة فقط" icon={<ShieldCheck size={18} />} accent="green" />
      <StatCard label="آخر تحديث للسيناريو" value="الآن" hint="بيئة محاكاة — لا أجهزة متصلة" icon={<Clock3 size={18} />} accent="slate" />
    </div>

    <div className="overview-grid">
      <section className="panel patients-panel">
        <div className="panel-heading"><div><h2>قائمة المرضى</h2><p>اختر ملفاً لمراجعة خطه الزمني</p></div><label className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن مريض" aria-label="ابحث عن مريض" /></label></div>
        <div className="patient-list">
          {filtered.map((patient) => {
            const latest = latestReading(patient);
            return <button className="patient-row" key={patient.id} onClick={() => navigate(`/patients/${patient.id}`)}>
              <PatientAvatar patient={patient} />
              <div className="patient-row-main"><strong>{patient.name}</strong><span>{patient.age} سنة · {patient.summary}</span><ConfidenceBadge patient={patient} /></div>
              <div className="patient-row-metric"><b>{displayNumber(latest.values.heartRate)} <small>نبضة</small></b><span>المرجع {displayNumber(patient.baseline.heartRate)}</span></div>
              <PatientStatus patient={patient} actions={actions} />
              <ChevronLeft className="row-chevron" size={18} aria-hidden="true" />
            </button>;
          })}
          {!filtered.length && <div className="empty-state">لا يوجد مريض بهذا الاسم.</div>}
        </div>
        <div className="panel-footer"><span>البيانات الاصطناعية منفصلة عن أي جهاز فعلي.</span><button className="text-button" onClick={() => navigate("/learning")}>افهم طريقة القراءة <ChevronLeft size={15} /></button></div>
      </section>

      <section className="panel trend-panel">
        <div className="panel-heading"><div><h2>مسار النبض — أحمد بن سالم</h2><p>القياس مقارنة بخط أساسه الشخصي</p></div><button className="icon-button" aria-label="افتح ملف أحمد" onClick={() => navigate(`/patients/${trend.id}`)}><ChevronLeft size={18} /></button></div>
        <div className="chart-legend"><span><i className="legend-dot legend-blue" /> نبض الراحة</span><span><i className="legend-line" /> المرجع {displayNumber(70)}</span></div>
        <div className="chart-wrap" dir="ltr"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{ top: 12, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="#e9eff3" strokeDasharray="4 5" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#738397", fontSize: 11 }} />
          <YAxis domain={[60, 82]} tickLine={false} axisLine={false} tick={{ fill: "#738397", fontSize: 11 }} />
          <Tooltip formatter={(value) => [`${value} نبضة/دقيقة`, "النبض"]} labelStyle={{ direction: "rtl", color: "#182f42" }} />
          <ReferenceLine y={70} stroke="#0f9a7a" strokeDasharray="5 5" />
          <Line type="monotone" dataKey="value" stroke="#1475a5" strokeWidth={2.6} dot={{ r: 3, fill: "#1475a5", strokeWidth: 2, stroke: "white" }} activeDot={{ r: 5 }} />
        </LineChart></ResponsiveContainer></div>
        <div className="trend-note"><span className="trend-icon"><TrendingUp size={17} /></span><p><strong>اتجاه صاعد لثلاث قراءات.</strong> آخر قياس {displayNumber(78)} مقابل مرجع شخصي {displayNumber(70)}. تُعرض الإشارة للمراجعة، ولا تعني تشخيصاً.</p></div>
      </section>
    </div>

    <section className="panel alert-list-panel">
      <div className="panel-heading"><div><h2>إشارات تحتاج الانتباه</h2><p>كل إشارة تعرض مرجعها وجودة البيانات قبل اتخاذ القرار</p></div><span className="subtle-chip">{displayNumber(openAlerts)} مفتوحة</span></div>
      {patients.filter((patient) => getPatientAlert(patient) && !actions.some((action) => action.alertId === getPatientAlert(patient)?.id)).map((patient) => {
        const alert = getPatientAlert(patient)!;
        const confidence = scoreDataConfidence(patient);
        return <div className="alert-row" key={alert.id}>
          <span className="alert-symbol"><AlertCircle size={18} /></span>
          <div className="alert-row-copy"><strong>{patient.name} · ارتفاع تدريجي في نبض الراحة</strong><span>{displayNumber(alert.value)} مقابل مرجع {displayNumber(alert.baseline)} · Z-Score {formatSigned(alert.z)} · ثقة البيانات {confidence.label}</span></div>
          <button className="secondary-button small" onClick={() => navigate(`/patients/${patient.id}`)}>لماذا ظهر؟ <ChevronLeft size={15} /></button>
        </div>;
      })}
      {!openAlerts && <div className="empty-state inline-empty"><CheckCircle2 size={18} /> لا توجد إشارات مفتوحة في هذا العرض.</div>}
    </section>
  </div>;
}

function MetricTile({ patient, metric }: { patient: SyntheticPatient; metric: MetricKey }) {
  const latest = latestReading(patient).values[metric];
  const z = robustZScore(latest, metricStats(patient, metric));
  const Icon = metric === "heartRate" ? HeartPulse : metric === "sleepHours" ? Moon : metric === "temperature" ? Thermometer : Activity;
  return <div className="metric-tile"><div className="metric-top"><span>{METRICS[metric].label}</span><Icon size={17} aria-hidden="true" /></div><div className="metric-value">{displayNumber(latest, metric === "temperature" || metric === "sleepHours" ? 1 : 0)} <small>{METRICS[metric].unit}</small></div><div className="metric-baseline">المرجع الشخصي: {displayNumber(patient.baseline[metric], metric === "temperature" || metric === "sleepHours" ? 1 : 0)} · Z {formatSigned(z)}</div></div>;
}

function AlertExplanation({ patient }: { patient: SyntheticPatient }) {
  const alert = getPatientAlert(patient);
  const quality = scoreDataConfidence(patient);
  if (!alert) return <div className="no-alert-card"><ShieldCheck size={19} /><div><strong>{quality.score < 60 ? "بيانات غير كافية لإصدار إشارة موثوقة" : "لا توجد إشارة مفتوحة لهذا المريض"}</strong><span>{quality.score < 60 ? `${quality.note}. أضف قياسات كافية قبل تفسير المسار.` : "القراءة الأخيرة ضمن نمط المرجع في هذا السيناريو."}</span></div></div>;
  return <div className={`explanation-card ${alert.severe ? "explanation-urgent" : ""}`}>
    <div className="explanation-head"><span className="explanation-mark"><Info size={18} /></span><div><strong>لماذا ظهر هذا التنبيه؟</strong><span>{alert.level} · {dateTime(alert.at)}</span></div></div>
    <div className="formula-grid">
      <div><small>القياس</small><strong>{displayNumber(alert.value)} <i>نبضة/دقيقة</i></strong></div>
      <div><small>الوسيط الشخصي</small><strong>{displayNumber(alert.baseline)} <i>نبضة/دقيقة</i></strong></div>
      <div><small>MAD</small><strong>{displayNumber(alert.mad, 2)}</strong></div>
      <div><small>Robust Z-Score</small><strong className="z-value">{formatSigned(alert.z)}</strong></div>
      <div><small>Isolation Forest</small><strong>{displayNumber(alert.forest, 2)} <i>إشارة مساعدة</i></strong></div>
      <div><small>جودة البيانات</small><strong>{displayNumber(quality.score)}٪ <i>{quality.label}</i></strong></div>
    </div>
    <div className="formula-explainer">Z = ٠٫٦٧٤٥ × (القراءة − وسيط خط الأساس) ÷ MAD. نتيجة Isolation Forest معلومة مساعدة ولا تطلق التنبيه وحدها.</div>
    <div className="quality-note"><ShieldCheck size={15} /> {quality.note}. جودة البيانات مقياس تغطية وليست ثقة تشخيصية.</div>
    {alert.severe && <div className="emergency-banner"><ShieldAlert size={18} /><strong>هاذي إشارة طبية عاجلة، اتصل بطبيبك أو بالإسعاف أو بخدمات الطوارئ المحلية.</strong></div>}
  </div>;
}

function ContextForm({ patientId, onAdd }: { patientId: string; onAdd: (patientId: string, tag: ContextTag, note: string) => void }) {
  const [open, setOpen] = useState(false);
  const [tag, setTag] = useState<ContextTag>("نوم ضعيف");
  const [note, setNote] = useState("");
  const options: ContextTag[] = ["رياضة", "دواء فائت", "نوم ضعيف", "توتر", "أعراض", "أخرى"];
  function submit(event: React.FormEvent) {
    event.preventDefault();
    onAdd(patientId, tag, note);
    setNote("");
    setOpen(false);
  }
  return <div className="context-tools">
    {!open ? <button className="secondary-button" onClick={() => setOpen(true)}><Plus size={16} /> إضافة سياق من المريض</button> :
      <form className="context-form" onSubmit={submit}>
        <label>نوع السياق<select value={tag} onChange={(event) => setTag(event.target.value as ContextTag)}>{options.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>ملاحظة قصيرة<input value={note} maxLength={120} onChange={(event) => setNote(event.target.value)} placeholder="مثال: نوم متقطع الليلة الماضية" /></label>
        <div className="form-actions"><button className="primary-button small" type="submit">حفظ في العرض</button><button className="text-button" type="button" onClick={() => setOpen(false)}>إلغاء</button></div>
      </form>}
    <small>تظهر الملاحظة كسياق فقط ولا تلغي التنبيه آلياً. تحفظ في هذا المتصفح.</small>
  </div>;
}

function AlertFeedback({ patient, actions, onAction }: { patient: SyntheticPatient; actions: AlertActionRecord[]; onAction: (patientId: string, alertId: string, action: "acknowledged" | "dismissed", reason: AlertActionRecord["reason"]) => void }) {
  const alert = getPatientAlert(patient);
  const [reason, setReason] = useState<AlertActionRecord["reason"]>("إنذار كاذب");
  const [dismissOpen, setDismissOpen] = useState(false);
  if (!alert) return null;
  const current = actions.find((item) => item.alertId === alert.id);
  if (current) return <div className="action-record"><CheckCircle2 size={18} /><div><strong>{current.action === "acknowledged" ? "تم الإقرار بالتنبيه" : "تم رفض/إغلاق التنبيه"}</strong><span>السبب: {current.reason} · {dateTime(current.at)}</span></div><span className="local-note">سجل محلي</span></div>;
  return <div className="alert-actions">
    <button className="primary-button" onClick={() => onAction(patient.id, alert.id, "acknowledged", "مفيد")}><Check size={16} /> إقرار · مفيد</button>
    {!dismissOpen ? <button className="secondary-button" onClick={() => setDismissOpen(true)}><X size={16} /> رفض/إغلاق مع السبب</button> : <div className="dismiss-box"><label>سبب الإغلاق<select value={reason} onChange={(event) => setReason(event.target.value as AlertActionRecord["reason"])}><option>إنذار كاذب</option><option>سياق معروف</option><option>أخرى</option></select></label><button className="secondary-button small" onClick={() => onAction(patient.id, alert.id, "dismissed", reason)}>تأكيد الإغلاق</button><button className="text-button" onClick={() => setDismissOpen(false)}>إلغاء</button></div>}
  </div>;
}

export function PatientDetailView({ patientId, navigate, contexts, actions, onAddContext, onAlertAction }: {
  patientId: string;
  navigate: Navigate;
  contexts: ContextEvent[];
  actions: AlertActionRecord[];
  onAddContext: (patientId: string, tag: ContextTag, note: string) => void;
  onAlertAction: (patientId: string, alertId: string, action: "acknowledged" | "dismissed", reason: AlertActionRecord["reason"]) => void;
}) {
  const patient = getPatient(patientId);
  if (!patient) return <div className="page-content"><div className="empty-state">لم يتم العثور على ملف المريض التجريبي.</div><button className="secondary-button" onClick={() => navigate("/")}>العودة للوحة</button></div>;
  const alert = getPatientAlert(patient);
  const events = [...patient.contextEvents, ...contexts.filter((event) => event.patientId === patient.id)].sort((a, b) => b.at.localeCompare(a.at));
  const chartData = patient.readings.slice(-14).map((reading) => ({ date: displayDate(reading.at), time: displayTime(reading.at), pulse: reading.values.heartRate }));
  const printSummary = () => window.print();

  return <div className="page-content patient-page">
    <div className="back-row"><button className="text-button" onClick={() => navigate("/")}><ArrowDownLeft size={16} /> العودة إلى المرضى</button><span>{demoLabel}</span></div>
    <PageHeading eyebrow="التوأم الرقمي · ملف تجريبي" title={patient.name} description={`${patient.age} سنة · ${patient.sex} · ${patient.summary}`} action={<button className="secondary-button print-trigger" onClick={printSummary}><FileText size={17} /> ملخص الطبيب · طباعة / PDF</button>} />
    <div className="patient-intro panel"><PatientAvatar patient={patient} size="large" /><div className="patient-intro-copy"><strong>المرجع الشخصي هو أساس المقارنة</strong><span>يقارن MEDTWIN القياس الجديد بتاريخ هذا الملف. لا يطبق عتبة عامة موحدة على جميع المرضى.</span></div><ConfidenceBadge patient={patient} expanded /></div>

    <div className="metric-grid">{(["heartRate", "sleepHours", "temperature", "systolic"] as MetricKey[]).map((metric) => <MetricTile key={metric} patient={patient} metric={metric} />)}</div>

    <div className="patient-main-grid">
      <section className="panel chart-panel">
        <div className="panel-heading"><div><h2>النبض عبر الزمن</h2><p>خط المرجع: وسيط القراءات السابقة · الهدف إظهار المسار لا التشخيص</p></div><span className="subtle-chip">آخر ١٤ قراءة</span></div>
        <div className="chart-legend"><span><i className="legend-dot legend-blue" /> القياس</span><span><i className="legend-line" /> خط الأساس {displayNumber(patient.baseline.heartRate)}</span></div>
        <div className="chart-wrap chart-tall" dir="ltr"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 12, right: 8, left: -15, bottom: 0 }}>
          <defs><linearGradient id="pulseFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#1475a5" stopOpacity={0.18} /><stop offset="95%" stopColor="#1475a5" stopOpacity={0.01} /></linearGradient></defs>
          <CartesianGrid stroke="#e9eff3" strokeDasharray="4 5" vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: "#738397", fontSize: 11 }} minTickGap={18} />
          <YAxis domain={[58, 84]} tickLine={false} axisLine={false} tick={{ fill: "#738397", fontSize: 11 }} />
          <Tooltip formatter={(value) => [`${value} نبضة/دقيقة`, "النبض"]} labelStyle={{ direction: "rtl" }} />
          <ReferenceLine y={patient.baseline.heartRate} stroke="#0f9a7a" strokeDasharray="5 5" label={{ value: "المرجع", position: "insideTopRight", fill: "#0f8068", fontSize: 11 }} />
          <Area type="monotone" dataKey="pulse" stroke="#1475a5" strokeWidth={2.5} fill="url(#pulseFill)" dot={{ r: 3, fill: "#1475a5", stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </AreaChart></ResponsiveContainer></div>
        <div className="chart-caption"><span>كل النقاط موسومة بأنها اصطناعية.</span><span>الوحدة: نبضة/دقيقة</span></div>
      </section>
      <section className="panel alert-detail-panel">
        <div className="panel-heading"><div><h2>التنبيه والشرح</h2><p>افحص القيم قبل تسجيل المراجعة</p></div><CircleHelp size={19} className="muted-icon" /></div>
        <AlertExplanation patient={patient} />
        {alert && <AlertFeedback patient={patient} actions={actions} onAction={onAlertAction} />}
      </section>
    </div>

    <section className="panel context-panel">
      <div className="panel-heading"><div><h2>السياق والخط الزمني</h2><p>القياسات وملاحظات المريض في ترتيب زمني واحد</p></div><CalendarDays size={19} className="muted-icon" /></div>
      <ContextForm patientId={patient.id} onAdd={onAddContext} />
      <div className="timeline">
        {[...patient.readings.slice(-4).map((reading) => ({ id: reading.id, at: reading.at, type: "reading" as const, text: `نبض الراحة ${displayNumber(reading.values.heartRate)} · نوم ${displayNumber(reading.values.sleepHours, 1)} ساعة`, tag: undefined as string | undefined })), ...events.map((event) => ({ id: event.id, at: event.at, type: "context" as const, text: event.note || event.tag, tag: event.tag }))]
          .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8).map((item) => <div className={`timeline-item timeline-${item.type}`} key={item.id}><span className="timeline-point">{item.type === "reading" ? <Activity size={14} /> : <Info size={14} />}</span><div className="timeline-copy"><div><strong>{item.type === "reading" ? "قياس حيوي" : `سياق: ${item.tag}`}</strong>{item.type === "context" && <span className="context-chip">{item.tag}</span>}</div><p>{item.text}</p></div><time>{dateTime(item.at)}</time></div>)}
      </div>
    </section>

    <section className="panel audit-panel">
      <div className="panel-heading"><div><h2>سجل المراجعة</h2><p>الإقرار أو الإغلاق محفوظ محلياً في هذا المتصفح</p></div><ShieldCheck size={18} className="muted-icon" /></div>
      {actions.filter((item) => item.patientId === patient.id).length ? actions.filter((item) => item.patientId === patient.id).map((item) => <div className="audit-entry" key={`${item.alertId}-${item.at}`}><span className="audit-bullet" /><div><strong>{item.action === "acknowledged" ? "إقرار بإشارة مفيدة" : `إغلاق الإشارة: ${item.reason}`}</strong><span>تم بواسطة مستخدم العرض · {dateTime(item.at)}</span></div><small>سجل تجريبي</small></div>) : <div className="empty-state inline-empty">لم تُسجل أي إجراءات لهذا الملف بعد.</div>}
    </section>

    <div className="print-sheet">
      <div className="print-brand"><strong>MEDTWIN</strong><span>ملخص متابعة تجريبي</span></div>
      <h1>ملخص متابعة المريض: {patient.name}</h1><p>{patient.age} سنة · {patient.sex} · أُعدّ في {new Intl.DateTimeFormat(localeFor(), { dateStyle: "full", timeStyle: "short" }).format(new Date())}</p>
      <div className="print-warning">بيانات اصطناعية لغرض العرض التعليمي. هذا الملخص لا يقدم تشخيصاً أو خطة علاج.</div>
      <h2>المؤشرات والمرجع الشخصي</h2><table><thead><tr><th>المؤشر</th><th>آخر قياس</th><th>المرجع الشخصي</th><th>التغير</th></tr></thead><tbody>{(["heartRate", "sleepHours", "temperature", "systolic"] as MetricKey[]).map((metric) => <tr key={metric}><td>{METRICS[metric].label}</td><td>{displayNumber(latestReading(patient).values[metric], metric === "sleepHours" || metric === "temperature" ? 1 : 0)} {METRICS[metric].unit}</td><td>{displayNumber(patient.baseline[metric], metric === "sleepHours" || metric === "temperature" ? 1 : 0)} {METRICS[metric].unit}</td><td>{formatSigned(metricZ(patient, metric))}</td></tr>)}</tbody></table>
      <h2>تفسير الإشارة</h2>{alert ? <p>نبض الراحة {displayNumber(alert.value)} مقابل وسيط شخصي {displayNumber(alert.baseline)}، Robust Z-Score {formatSigned(alert.z)}، MAD {displayNumber(alert.mad, 2)}. درجة جودة البيانات {scoreDataConfidence(patient).score}٪ ({scoreDataConfidence(patient).label}). {scoreDataConfidence(patient).note}.</p> : <p>لا توجد إشارة مفتوحة في بيانات هذا السيناريو.</p>}
      <h2>حالة التنبيه والتفاعل</h2>{actions.filter((item) => item.patientId === patient.id).length ? <ul>{actions.filter((item) => item.patientId === patient.id).map((item) => <li key={`${item.alertId}-${item.at}`}>{item.action === "acknowledged" ? "تم الإقرار" : "تم الإغلاق"} — السبب: {item.reason} ({dateTime(item.at)})</li>)}</ul> : <p>لا يوجد إقرار أو إغلاق مسجل لهذا الملف.</p>}
      <h2>السياق المسجل</h2>{events.length ? <ul>{events.slice(0, 5).map((event) => <li key={event.id}>{event.tag} — {event.note || "دون ملاحظة"} ({dateTime(event.at)})</li>)}</ul> : <p>لا توجد ملاحظات سياقية.</p>}
      <footer>مصدر البيانات: محاكاة MEDTWIN AI · لا توجد أجهزة متصلة · لا تُستخدم هذه النسخة لاتخاذ قرار علاجي.</footer>
    </div>
  </div>;
}

export function SimulationView() {
  const [scenario, setScenario] = useState<"steady" | "drift" | "severe">("drift");
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setStep((current) => {
      if (current >= 7) { setPlaying(false); return 7; }
      return current + 1;
    }), 700);
    return () => window.clearInterval(timer);
  }, [playing]);
  const values = scenario === "steady" ? [70, 71, 69, 70, 72, 70, 69, 71] : scenario === "severe" ? [70, 72, 75, 79, 82, 84, 87, 89] : [70, 71, 72, 74, 75, 77, 78, 78];
  const data = values.map((value, index) => ({ hour: `${index * 6} ${localeFor() === "ar-TN" ? "س" : "h"}`, value, sleep: scenario === "steady" ? 7.2 : Math.max(4.8, 7.2 - index * 0.3) }));
  const current = values[Math.min(step, values.length - 1)];
  const z = robustZScore(current, { median: 70, mad: 1.9 });
  const severe = scenario === "severe" && step >= 4;
  function reset() { setPlaying(false); setStep(0); }
  return <div className="page-content">
    <PageHeading eyebrow="مختبر تعليمي" title="محاكاة ٤٨ ساعة" description="أعد تشغيل مسار اصطناعي وقارن السيناريو المستقر بالانحراف التدريجي." action={demoLabel} />
    <section className="simulation-banner"><div className="sim-banner-icon"><Activity size={24} /></div><div><strong>لا توجد أجهزة أو مرضى حقيقيون في هذه المحاكاة</strong><span>القيم مولّدة وثابتة لإظهار كيف يتغير المسار الشخصي ودرجة البيانات.</span></div><span className="subtle-chip">48h · Synthetic</span></section>
    <div className="scenario-grid">
      {[{ id: "steady", title: "مسار مستقر", text: "تذبذب يومي قريب من المرجع", icon: <ShieldCheck size={20} /> }, { id: "drift", title: "انحراف تدريجي", text: "نبض صاعد مع تراجع النوم", icon: <TrendingUp size={20} /> }, { id: "severe", title: "حالة شديدة تعليمية", text: "اختبار رسالة التصعيد الثابتة", icon: <ShieldAlert size={20} /> }].map((item) => <button key={item.id} className={`scenario-card ${scenario === item.id ? "scenario-active" : ""}`} onClick={() => { setScenario(item.id as typeof scenario); reset(); }}><span>{item.icon}</span><strong>{item.title}</strong><small>{item.text}</small></button>)}
    </div>
    <div className="simulation-grid">
      <section className="panel simulation-chart-panel"><div className="panel-heading"><div><h2>القياس عبر ٤٨ ساعة</h2><p>الساعة الافتراضية {displayNumber(step * 6)} من ٤٨</p></div><span className="status-pill status-review">{step < 3 ? "مراقبة" : severe ? "تصعيد تعليمي" : "تغير مرصود"}</span></div>
        <div className="chart-wrap chart-tall" dir="ltr"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 16, right: 10, left: -14, bottom: 0 }}><CartesianGrid stroke="#e9eff3" strokeDasharray="4 5" vertical={false} /><XAxis dataKey="hour" tickLine={false} axisLine={false} tick={{ fill: "#738397", fontSize: 12 }} /><YAxis domain={[60, 92]} tickLine={false} axisLine={false} tick={{ fill: "#738397", fontSize: 11 }} /><Tooltip formatter={(value) => [`${value} نبضة/دقيقة`, "النبض"]} /><ReferenceLine y={70} stroke="#0f9a7a" strokeDasharray="5 5" /><Line dataKey="value" type="monotone" stroke="#1475a5" strokeWidth={2.7} dot={{ r: 4 }} activeDot={{ r: 5 }} /></LineChart></ResponsiveContainer></div>
        <div className="progress-track"><span style={{ width: `${(step / 7) * 100}%` }} /></div><div className="simulation-controls"><button className="primary-button" onClick={() => { if (step >= 7) setStep(0); setPlaying((current) => !current); }}>{playing ? <Pause size={16} /> : <Play size={16} />}{playing ? "إيقاف مؤقت" : step >= 7 ? "إعادة التشغيل" : "تشغيل المسار"}</button><button className="secondary-button" onClick={reset}><RotateCcw size={16} /> إعادة من البداية</button><span>كل خطوة تمثل ٦ ساعات</span></div>
      </section>
      <aside className="panel sim-readout"><div className="eyebrow">القراءة الحالية</div><div className="sim-value">{displayNumber(current)}<small>نبضة/دقيقة</small></div><div className="sim-readout-line">المرجع الشخصي <b>٧٠</b></div><div className="sim-readout-line">Robust Z-Score <b>{formatSigned(z)}</b></div><div className="sim-readout-line">جودة البيانات <b>{scenario === "drift" ? "متوسطة · قياسات ليلية ناقصة" : "مرتفعة في هذا السيناريو"}</b></div><div className="sim-readout-note"><Info size={15} /> الشذوذ يحتاج مراجعة بشرية ولا يمثل تشخيصاً.</div>{severe && <div className="emergency-banner"><ShieldAlert size={18} /><strong>هاذي إشارة طبية عاجلة، اتصل بطبيبك أو بالإسعاف أو بخدمات الطوارئ المحلية.</strong></div>}</aside>
    </div>
    <div className="panel context-hint"><Moon size={17} /><span>السياق مثل الرياضة أو النوم الضعيف يظهر بجانب القياس كي يراجع الطبيب التوقيت. لا يُخفّض التنبيه تلقائياً.</span></div>
  </div>;
}

export function LearningView() {
  const [answer, setAnswer] = useState<number | null>(null);
  const options = ["اعتبار قراءة واحدة تشخيصاً مؤكداً", "مقارنة التغير بخط أساس المريض، ثم مراجعة جودة البيانات والسياق", "تجاهل التغير لأن الرقم قد يكون ضمن نطاق شخص آخر"];
  return <div className="page-content">
    <PageHeading eyebrow="تعلم ووعي" title="اقرأ الإشارة قبل القرار" description="سيناريو قصير يوضح لماذا يهم المرجع الشخصي وجودة البيانات والسياق." action={demoLabel} />
    <div className="learning-grid"><section className="panel lesson-card"><div className="lesson-icon"><BookOpen size={23} /></div><div className="eyebrow">سيناريو ١ · أحمد</div><h2>ماذا تغيّر؟</h2><p>نبض الراحة المعتاد في هذا الملف {displayNumber(70)} نبضة/دقيقة. ظهرت قراءة ٧٨ لعدة أيام، وتراجعت جودة النوم. توجد قياسات ليلية مفقودة.</p><div className="lesson-metrics"><span><strong>٧٨</strong><small>القراءة الحالية</small></span><span><strong>٧٠</strong><small>المرجع الشخصي</small></span><span><strong>متوسطة</strong><small>ثقة البيانات</small></span></div><div className="lesson-question"><strong>ما الخطوة الأقرب لقراءة مسؤولة؟</strong><div className="answer-list">{options.map((option, index) => <button key={option} className={`answer-option ${answer === index ? index === 1 ? "answer-correct" : "answer-wrong" : ""}`} onClick={() => setAnswer(index)}><span>{String.fromCharCode(65 + index)}</span>{option}{answer === index && (index === 1 ? <CheckCircle2 size={18} /> : <X size={18} />)}</button>)}</div>{answer !== null && <div className={`answer-feedback ${answer === 1 ? "feedback-good" : "feedback-bad"}`}>{answer === 1 ? "صحيح. راجع الاتجاه وجودة القياسات والسياق. التنبيه دعم للمراجعة ولا يحدد تشخيصاً." : "حاول مجدداً: قارن بالمرجع الفردي وافحص التغطية والسياق قبل تفسير الإشارة."}</div>}</div></section>
    <aside className="panel learning-side"><div className="panel-heading"><div><h2>مبادئ القراءة</h2><p>ما الذي يجب أن يظهر للطبيب؟</p></div><Stethoscope size={19} className="muted-icon" /></div><div className="principle-list"><div><span>١</span><p><strong>المسار قبل العتبة</strong><small>التغير المتكرر قد يكون أهم من قيمة منفردة.</small></p></div><div><span>٢</span><p><strong>جودة البيانات منفصلة</strong><small>نقص القياسات يخفض الثقة في الإشارة، لا يخفيها.</small></p></div><div><span>٣</span><p><strong>السياق يُراجع ولا يُفترض</strong><small>وسم الرياضة أو النوم لا يلغي التنبيه آلياً.</small></p></div><div><span>٤</span><p><strong>دعم قرار لا تشخيص</strong><small>الطبيب يراجع السجل والسياق ويحدد الخطوة.</small></p></div></div><button className="secondary-button full-button" onClick={() => setAnswer(null)}><RotateCcw size={16} /> إعادة الاختبار</button></aside></div>
  </div>;
}

const urgentTerms = ["ألم في الصدر", "وجيعة في الصدر", "وجيعة صدر", "ضيق التنفس", "صعوبة التنفس", "ما نجمش نتنفس", "فقدان الوعي", "إغماء", "نزيف شديد", "ضعف مفاجئ", "douleur poitrine", "douleur thoracique", "essoufflement", "perte de connaissance", "chest pain", "shortness of breath", "difficulty breathing", "unconscious", "fainting", "severe bleeding", "sudden weakness"];
function isUrgentMessage(text: string) { const normalized = text.toLowerCase(); return urgentTerms.some((term) => normalized.includes(term)); }
function localAssistantReply(text: string, patient: SyntheticPatient): { text: string; urgent: boolean } {
  if (isUrgentMessage(text)) return { text: "هاذي إشارة طبية عاجلة، اتصل بطبيبك أو بالإسعاف أو بخدمات الطوارئ المحلية الآن. لن أواصل الشرح العام في هذه الحالة.", urgent: true };
  const alert = getPatientAlert(patient);
  if (alert?.severe) return { text: "هاذي إشارة طبية عاجلة، اتصل بطبيبك أو بالإسعاف أو بخدمات الطوارئ المحلية. لا تعتمد على المحادثة لتقييم الحالة.", urgent: true };
  const lower = text.toLowerCase();
  if (["خط الأساس", "لماذا", "النبض", "تغير", "baseline", "why", "heart rate", "change", "référence", "pourquoi", "pouls", "changement"].some((term) => lower.includes(term))) {
    return { text: `في هذا السيناريو، آخر نبض راحة هو ${displayNumber(latestReading(patient).values.heartRate)} مقابل وسيط شخصي ${displayNumber(patient.baseline.heartRate)}. درجة Robust Z-Score هي ${formatSigned(alert?.z ?? metricZ(patient, "heartRate"))}. جودة البيانات ${scoreDataConfidence(patient).label}؛ ${scoreDataConfidence(patient).note}. هذه إشارة للمراجعة وليست تشخيصاً.`, urgent: false };
  }
  if (["قلق", "تشخيص", "مرض", "دواء", "diagnosis", "medicine", "medication", "disease", "diagnostic", "médicament", "maladie"].some((term) => lower.includes(term))) {
    return { text: "لا يستطيع MEDTWIN تشخيص مرض أو اقتراح تعديل دواء. يمكنه عرض التغير عن المرجع والسياق المسجل ليساعد على تحضير النقاش مع الطبيب. عند وجود عرض حرج، اتصل بخدمات الطوارئ المحلية.", urgent: false };
  }
  if (["بيانات", "ثقة", "ليل", "data", "confidence", "night", "données", "fiabilité", "nuit"].some((term) => lower.includes(term))) {
    return { text: `ثقة البيانات في هذا الملف ${scoreDataConfidence(patient).label} (${scoreDataConfidence(patient).score}٪). السبب: ${scoreDataConfidence(patient).note}. غياب القياسات لا يعني أن الحالة مستقرة؛ يلزم مراجعة التغطية قبل تفسير المسار.`, urgent: false };
  }
  return { text: `أستطيع شرح خط الأساس أو جودة البيانات أو سبب التنبيه في ملف ${patient.name}. جرّب أحد الأسئلة المقترحة. هذا مساعد توعوي تجريبي، وليس بديلاً عن الطبيب.`, urgent: false };
}

type ChatMessage = { role: "assistant" | "user"; content: string; urgent?: boolean };
export function AssistantView({ patientId }: { patientId: string }) {
  const patient = getPatient(patientId) || getPatient("ahmed-ben-salem")!;
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: "assistant", content: `مرحباً، أنا مساعد MEDTWIN التوعوي التجريبي. أشرح ما تغيّر في ملف ${patient.name} وأوضح جودة البيانات. لا أقدم تشخيصاً أو علاجاً.` }]);
  const prompts = ["لماذا ظهر التنبيه؟", "كيف أقرأ جودة البيانات؟", "حضّر ملخصاً للطبيب"];
  function send(text = input) {
    const value = text.trim();
    if (!value) return;
    const reply = ["ملخصاً للطبيب", "préparer un résumé", "prepare a clinician summary"].some((term) => value.toLowerCase().includes(term))
      ? { text: `ملخص ${patient.name}: آخر نبض ${displayNumber(latestReading(patient).values.heartRate)} مقابل المرجع ${displayNumber(patient.baseline.heartRate)}. جودة البيانات ${scoreDataConfidence(patient).label}. راجع الخط الزمني والسياق قبل الاستنتاج.`, urgent: false }
      : localAssistantReply(value, patient);
    setMessages((current) => [...current, { role: "user", content: value }, { role: "assistant", content: reply.text, urgent: reply.urgent }]);
    setInput("");
  }
  return <div className="page-content assistant-page">
    <PageHeading eyebrow="مساعد توعوي" title="اسأل عن مسار المريض" description="شرح مبسط للقياسات والمرجع وجودة البيانات، مع قواعد ثابتة لتصعيد الأعراض الحرجة." action={<span className="subtle-chip">ردود تجريبية محلية</span>} />
    <div className="assistant-layout"><section className="panel chat-panel"><div className="chat-header"><div className="assistant-mark"><MessageCircle size={19} /></div><div><strong>مساعد MEDTWIN</strong><span>سياق المريض: {patient.name} · بيانات اصطناعية</span></div><span className="online-indicator">جاهز</span></div>
      <div className="chat-messages" aria-live="polite">{messages.map((message, index) => <div className={`chat-message ${message.role === "user" ? "chat-user" : "chat-assistant"}`} key={`${index}-${message.role}`}><span className="chat-avatar">{message.role === "assistant" ? <Activity size={15} /> : <UserRound size={15} />}</span><div className={message.urgent ? "chat-urgent" : "chat-bubble"}>{message.urgent && <ShieldAlert size={17} />}<p>{message.content}</p></div></div>)}</div>
      <div className="prompt-chips">{prompts.map((prompt) => <button key={prompt} onClick={() => send(prompt)}>{prompt}</button>)}</div>
      <form className="chat-form" onSubmit={(event) => { event.preventDefault(); send(); }}><input aria-label="اكتب سؤالاً عن البيانات" value={input} onChange={(event) => setInput(event.target.value)} placeholder="اكتب سؤالاً عن خط الأساس أو البيانات…" /><button className="primary-button" type="submit" disabled={!input.trim()} aria-label="إرسال السؤال"><ArrowDownLeft size={17} /></button></form>
      <div className="chat-disclaimer"><Info size={15} /> ردود العرض مبنية على قواعد محلية؛ لا تُرسل الرسائل لخدمة AI خارجية.</div>
    </section><aside className="panel assistant-context"><div className="panel-heading"><div><h2>ملخص السياق</h2><p>المعلومات التي يستخدمها الشرح</p></div><ShieldCheck size={18} className="muted-icon" /></div><div className="context-stat"><span>نبض الراحة</span><strong>{displayNumber(latestReading(patient).values.heartRate)} <small>مقابل {displayNumber(patient.baseline.heartRate)}</small></strong></div><div className="context-stat"><span>Robust Z-Score</span><strong>{formatSigned(getPatientAlert(patient)?.z ?? metricZ(patient, "heartRate"))}</strong></div><div className="context-stat"><span>ثقة البيانات</span><strong>{scoreDataConfidence(patient).label} · {scoreDataConfidence(patient).score}٪</strong></div><div className="assistant-safety"><ShieldAlert size={17} /><p><strong>قاعدة السلامة</strong><span>ذكر عرض حرج يوقف الشرح ويعرض توجيه الطوارئ الثابت.</span></p></div><div className="assistant-safety neutral"><Info size={17} /><p><strong>حدود النسخة</strong><span>لا تشخيص، لا دواء، ولا اتصال بخدمة توليد خارجية.</span></p></div></aside></div>
  </div>;
}
