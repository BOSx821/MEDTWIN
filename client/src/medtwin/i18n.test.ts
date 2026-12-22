import { describe, expect, it } from "vitest";
import { localeFor, translate } from "./i18n";

describe("MEDTWIN interface localization", () => {
  it("translates core labels into French and English while preserving Arabic", () => {
    expect(translate("نظرة عامة", "ar")).toBe("نظرة عامة");
    expect(translate("نظرة عامة", "fr")).toBe("Vue d’ensemble");
    expect(translate("نظرة عامة", "en")).toBe("Overview");
  });

  it("keeps the emergency escalation deterministic and translated", () => {
    const fixed = "هاذي إشارة طبية عاجلة، اتصل بطبيبك أو بالإسعاف أو بخدمات الطوارئ المحلية.";
    expect(translate(fixed, "ar")).toBe(fixed);
    expect(translate(fixed, "fr")).toBe("Signal médical urgent : contactez votre médecin ou les services d’urgence locaux.");
    expect(translate(fixed, "en")).toBe("This is a medical emergency signal. Contact your doctor or local emergency services.");
  });

  it("formats dates and numbers using the selected interface locale", () => {
    expect(localeFor("ar")).toBe("ar-TN");
    expect(localeFor("fr")).toBe("fr-FR");
    expect(localeFor("en")).toBe("en-US");
  });
});
