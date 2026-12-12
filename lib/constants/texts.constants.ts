// Every text the package shows a user, in Turkish: the reasons a rule fails its check, the
// holiday calendar's limit and the words of a rule's description. Programmer errors (a wrong
// argument type, a day that is not "YYYY-MM-DD") stay in English and are not here.

const ISSUE_TEXTS = {
  NOT_AN_OBJECT: "Tekrar kuralı okunamadı: kural bir nesne olmalı.",
  NOT_JSON: "Tekrar kuralı okunamadı: kayıtlı metin geçerli JSON değil.",
  UNKNOWN_FIELD: (field: string): string =>
    `Tekrar kuralında tanınmayan bir alan var: "${field}". Alanı silin ya da adını düzeltin.`,
  UNSUPPORTED_SCHEMA:
    "Bu tekrar kuralı programın tanımadığı bir biçimde kaydedilmiş. Programı güncelleyin.",
  MISSING_KIND:
    "Tekrarın sıklığını (günlük, haftalık, aylık, yıllık) ya da sayaç adımını seçin.",
  BOTH_KINDS:
    "Bir kural ya takvime ya sayaca göre tekrarlanır; ikisinden birini seçin.",
  INVALID_FREQUENCY: "Sıklık günlük, haftalık, aylık ya da yıllık olmalı.",
  INVALID_INTERVAL: "Tekrar aralığı 1 ile 999 arasında bir tam sayı olmalı.",
  INVALID_START:
    "Başlangıç için 1900 ile 9998 yılları arasında geçerli bir tarih girin.",
  INVALID_TIME: "Saati 00:00 ile 23:59 arasında, SS:DD biçiminde girin.",
  INVALID_WEEKDAYS: "Haftanın en az bir gününü seçin.",
  INVALID_MONTH_DAYS:
    "Ayın günlerini 1 ile 31 arasında ya da “ayın son günü” olarak seçin; en az bir gün gerekir.",
  INVALID_NTH_WEEKDAY:
    "Ayın kaçıncı haftasını (ilk, ikinci, üçüncü, dördüncü ya da son) ve haftanın gününü seçin.",
  INVALID_MONTH: "Ay 1 ile 12 arasında olmalı.",
  WEEKDAYS_NOT_WEEKLY: "Haftanın günleri yalnız haftalık tekrarda seçilir.",
  MONTH_DAYS_NOT_MONTHLY:
    "Ayın günleri yalnız aylık ve yıllık tekrarda seçilir.",
  NTH_WEEKDAY_NOT_MONTHLY:
    "Ayın kaçıncı haftası yalnız aylık ve yıllık tekrarda seçilir.",
  MONTH_NOT_YEARLY: "Ay yalnız yıllık tekrarda seçilir.",
  CONFLICTING_DAYS:
    "Ya ayın günlerini ya da ayın kaçıncı haftasını seçin; ikisi birlikte olmaz.",
  INVALID_END: "Bitişi ya tekrar sayısıyla ya da bitiş tarihiyle verin.",
  INVALID_COUNT: "Tekrar sayısı 1 ile 10.000 arasında bir tam sayı olmalı.",
  INVALID_UNTIL:
    "Bitiş için 1900 ile 9998 yılları arasında geçerli bir tarih girin.",
  UNTIL_BEFORE_START: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
  INVALID_EXCEPT:
    "Hariç tutulan günler 1900 ile 9998 yılları arasında geçerli tarihler olmalı; en çok 1.000 gün eklenebilir.",
  INVALID_NON_BUSINESS_DAY_ACTION:
    "Tatile denk gelen tekrar için atla, sonraki iş günü ya da önceki iş günü seçeneklerinden birini seçin.",
  INVALID_WEEKEND:
    "Hafta sonu günleri haftanın farklı günleri olmalı ve haftanın her günü hafta sonu olamaz.",
  INVALID_HALF_DAYS:
    "Yarım gün tatil (arife) için iş günü ya da tatil seçeneklerinden birini seçin.",
  NEVER_OCCURS:
    "Bu kural hiç gerçekleşmez: seçilen bütün günler her zaman hafta sonuna ya da resmî tatile denk geliyor ve bu günler atlanıyor.",
  INVALID_METER: "Sayaç türü km, çalışma saati ya da sayaç okuması olmalı.",
  INVALID_EVERY:
    "Sayaç adımı 1 ile 1.000.000.000 arasında bir tam sayı olmalı.",
  INVALID_METER_START:
    "Başlangıç okuması 0 ile 1.000.000.000.000 arasında bir tam sayı olmalı.",
  INVALID_METER_UNTIL:
    "Bitiş okuması başlangıç okumasından büyük ve en çok 1.000.000.000.000 olmalı.",
} as const;

const ERROR_TEXTS = {
  OUTSIDE_HOLIDAY_CALENDAR: (day: string, from: string, to: string): string =>
    `${day} için resmî tatil takvimi yok (takvim ${from} ile ${to} arasını kapsıyor). Tatile göre kaydırmayı kapatın ya da bu aralıkta bir tarih seçin.`,
} as const;

// The words of a rule's description (describeRule). The grammar (which suffix a number or a
// month takes) is in describe-rule.ts; these are the fixed parts.
const DESCRIPTION_TEXTS = {
  everyDay: "Her gün",
  everyNDays: (count: number): string => `${count} günde bir`,
  everyWeek: "Her hafta",
  everyNWeeks: (count: number): string => `${count} haftada bir`,
  everyMonth: "Her ayın",
  everyNMonths: (count: number): string => `${count} ayda bir, ayın`,
  everyYear: "Her yıl",
  everyNYears: (count: number): string => `${count} yılda bir,`,
  and: "ve",
  day: "günü",
  days: "günleri",
  lastDay: "son gününde",
  shortMonths: "(bu günü olmayan aylarda ayın son gününde)",
  leapDay: "(artık yıl olmayan yıllarda 28 Şubat'ta)",
  ofMonth: (month: string): string => `${month} ayının`,
  ordinals: { 1: "ilk", 2: "ikinci", 3: "üçüncü", 4: "dördüncü", [-1]: "son" },
  time: (time: string): string => `saat ${time}`,
  from: (day: string): string => `${day} tarihinden başlayarak`,
  times: (count: number): string => `${count} kez`,
  until: (day: string): string => `${day} tarihine kadar`,
  except: (count: number): string => `${count} tarih hariç`,
  weekend: "hafta sonuna",
  weekendDay: (name: string): string => `${name} gününe`,
  weekendDays: (names: string): string => `${names} günlerine`,
  holidayOnly: "resmî tatile",
  weekendOrHoliday: (weekend: string): string =>
    `${weekend} ya da resmî tatile`,
  skip: (days: string): string => `${days} denk gelenler atlanır`,
  forward: (days: string): string =>
    `${days} denk gelirse sonraki iş gününe alınır`,
  backward: (days: string): string =>
    `${days} denk gelirse önceki iş gününe alınır`,
  eveHoliday: "arife öğleden sonrası tatil sayılır",
  meterEvery: {
    km: (step: string): string => `Her ${step} km'de bir`,
    hour: (step: string): string => `Her ${step} çalışma saatinde bir`,
    reading: (step: string): string => `Sayaç her ${step} arttığında`,
  },
  meterFrom: {
    km: (reading: string): string => `${reading} km'den başlayarak`,
    hour: (reading: string): string =>
      `${reading} çalışma saatinden başlayarak`,
    reading: (reading: string): string => `sayaç ${reading} iken başlayarak`,
  },
  meterUntil: {
    km: (reading: string): string => `${reading} km'ye kadar`,
    hour: (reading: string): string => `${reading} çalışma saatine kadar`,
    reading: (reading: string): string => `sayaç ${reading} olana kadar`,
  },
} as const;

export { DESCRIPTION_TEXTS, ERROR_TEXTS, ISSUE_TEXTS };
