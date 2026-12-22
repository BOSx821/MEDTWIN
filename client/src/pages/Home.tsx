import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Activity, BookOpen, HeartPulse, Home as HomeIcon, MessageCircle, RotateCcw, Settings2, ShieldCheck, Users } from "lucide-react";
import { AssistantView, LearningView, OverviewView, PatientDetailView, SimulationView } from "../medtwin/views";
import { useDemoState } from "../medtwin/demoState";
import { getPatient } from "../medtwin/data";
import { AppLanguage, getLanguage, LANGUAGES, Localized } from "../medtwin/i18n";
import "../medtwin/medtwin.css";

const navItems = [
  { path: "/", label: "نظرة عامة", icon: HomeIcon },
  { path: "/patients/ahmed-ben-salem", label: "ملف المريض", icon: Users },
  { path: "/simulation", label: "محاكاة ٤٨ ساعة", icon: Activity },
  { path: "/learning", label: "وضع التعلم", icon: BookOpen },
  { path: "/assistant", label: "المساعد التوعوي", icon: MessageCircle },
];

export default function Home() {
  const [location, navigate] = useLocation();
  const [language, setLanguage] = useState<AppLanguage>(getLanguage);
  const demo = useDemoState();
  const acknowledgedCount = useMemo(() => demo.actions.length, [demo.actions]);
  const page = location.startsWith("/patients/") ? "patient" : location === "/simulation" ? "simulation" : location === "/learning" ? "learning" : location === "/assistant" ? "assistant" : "overview";
  const patientId = location.startsWith("/patients/") ? decodeURIComponent(location.split("/")[2] || "") : "ahmed-ben-salem";
  const activePatient = getPatient(patientId) || getPatient("ahmed-ben-salem")!;

  useEffect(() => {
    document.documentElement.lang = language === "ar" ? "ar" : language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.dataset.language = language;
    window.localStorage.setItem("medtwin-language", language);
  }, [language]);

  return <div className="app-shell" dir={language === "ar" ? "rtl" : "ltr"}>
    <Localized language={language}>
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate("/")} aria-label="MEDTWIN، الصفحة الرئيسية"><span className="brand-mark"><HeartPulse size={23} /></span><span className="brand-text"><strong>MEDTWIN</strong><small>AI · متابعة شخصية</small></span></button>
        <div className="workspace-label">مساحة العرض <span className="workspace-dot" /></div>
        <nav className="side-nav" aria-label="التنقل الرئيسي">{navItems.map((item) => {
          const Icon = item.icon;
          const selected = item.path === "/" ? page === "overview" : item.path.startsWith("/patients") ? page === "patient" : location === item.path;
          return <button key={item.path} className={`nav-item ${selected ? "nav-active" : ""}`} onClick={() => navigate(item.path)} aria-current={selected ? "page" : undefined}><Icon size={18} /><span>{item.label}</span>{item.path === "/" && <small className="nav-count">{Math.max(0, 1 - Math.min(1, acknowledgedCount))}</small>}</button>;
        })}</nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-safety"><ShieldCheck size={18} /><div><strong>عرض آمن تجريبي</strong><span>لا بيانات حقيقية</span></div></div>
        <div className="sidebar-footer"><span className="version-mark">v0.1 · أكاديمي</span><span className="sidebar-footer-icon"><Settings2 size={16} /></span></div>
      </aside>
      <main className="main-area">
        <header className="topbar"><div className="breadcrumb"><span>MEDTWIN</span><i>/</i><strong>{page === "patient" ? "التوأم الرقمي" : page === "simulation" ? "المحاكاة" : page === "learning" ? "التعلم" : page === "assistant" ? "المساعد" : "المتابعة"}</strong></div><div className="topbar-tools"><label className="language-picker"><span className="sr-only">Language / اللغة</span><select value={language} onChange={(event) => setLanguage(event.target.value as AppLanguage)} aria-label="اختيار اللغة">{LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label><span className="environment-tag"><span /> بيئة محاكاة</span><button className="topbar-reset" onClick={demo.resetDemo} title="مسح تفاعلات العرض المحلية"><RotateCcw size={15} /><span>إعادة ضبط العرض</span></button><span className="topbar-avatar">ط</span></div></header>
        <div className="main-scroll">{page === "overview" && <OverviewView navigate={navigate} actions={demo.actions} />}
          {page === "patient" && <PatientDetailView patientId={patientId} navigate={navigate} contexts={demo.contexts} actions={demo.actions} onAddContext={demo.addContext} onAlertAction={demo.recordAlertAction} />}
          {page === "simulation" && <SimulationView />}
          {page === "learning" && <LearningView />}
          {page === "assistant" && <AssistantView patientId={activePatient.id} />}
        </div>
        <footer className="global-footer"><span>MEDTWIN AI · نموذج أولي تعليمي</span><span>دعم المتابعة، وليس بديلاً عن الرعاية الطبية</span></footer>
      </main>
    </Localized>
  </div>;
}
