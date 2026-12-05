import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { I18nManager, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import * as SecureStore from "expo-secure-store";

export type Locale = "en" | "fa";

const LOCALE_KEY = "instrimate.locale";

const messages = {
  en: {
    appName: "Instrimate",
    loadingAccount: "Loading your account...",
    welcome: "Welcome, {name}",
    signOut: "Sign out",
    createAccount: "Create your account",
    verifyEmailHeading: "Verify your email",
    welcomeBack: "Welcome back",
    name: "Name",
    email: "Email",
    verificationCode: "6-digit code",
    password: "Password",
    codeSentTo: "Code sent to {email}",
    createAccountButton: "Create account",
    verifyEmailButton: "Verify email",
    signIn: "Sign in",
    resendCode: "Resend code",
    createAccountLink: "Create an account",
    alreadyHaveAccount: "Already have an account",
    checkInbox: "Check your inbox for a 6-digit verification code.",
    resendAvailable: "You can resend in {seconds} seconds.",
    verificationResent: "A new verification code has been sent.",
    authenticationFailed: "Authentication failed",
    couldNotResend: "Could not resend the code",
    language: "Language",
    english: "English",
    dari: "دری",
    classes: "Classes",
    students: "Students",
    all: "All",
    active: "Active",
    archived: "Archived",
    classListEmpty: "No classes yet",
    studentListEmpty: "No students yet",
    addClass: "Add class",
    addStudent: "Add student",
    searchStudents: "Search students",
    description: "Description",
    className: "Class name",
    studentName: "Student name",
    phone: "Phone",
    guardianName: "Guardian name",
    guardianPhone: "Guardian phone",
    status: "Status",
    save: "Save",
    edit: "Edit",
    delete: "Delete",
    cancel: "Cancel",
    back: "Back",
    retry: "Retry",
    loading: "Loading...",
    loadError: "Could not load this record",
    createClass: "Create class",
    editClass: "Edit class",
    createStudent: "Create student",
    editStudent: "Edit student",
    classDetails: "Class details",
    studentDetails: "Student details",
    enrolledStudents: "Enrolled students",
    enrolledClasses: "Enrolled classes",
    noEnrolledStudents: "No students are enrolled",
    noEnrolledClasses: "No classes are enrolled",
    addStudentToClass: "Add student",
    remove: "Remove",
    confirmDeleteClass: "Delete this class?",
    confirmDeleteStudent: "Delete this student?",
    deleteWarning: "This action cannot be undone.",
    requiredName: "Name is required",
    invalidPhone: "Use 7 to 15 digits, optionally starting with +",
    descriptionTooLong: "Description cannot exceed 500 characters",
    saveError: "Could not save the record",
    deleteError: "Could not delete the record",
    enrollmentError: "Could not update enrollment",
    saved: "Saved",
    deleted: "Deleted",
    roster: "Roster",
    signOutAccount: "Sign out",
    profile: "Profile",
  },
  fa: {
    appName: "Instrimate",
    loadingAccount: "حساب شما در حال بارگیری است...",
    welcome: "خوش آمدید، {name}",
    signOut: "خارج شدن",
    createAccount: "حساب خود را بسازید",
    verifyEmailHeading: "ایمیل خود را تایید کنید",
    welcomeBack: "خوش آمدید",
    name: "نام",
    email: "ایمیل",
    verificationCode: "رمز ۶ رقمی",
    password: "رمز عبور",
    codeSentTo: "رمز به {email} ارسال شد",
    createAccountButton: "ساختن حساب",
    verifyEmailButton: "تایید ایمیل",
    signIn: "ورود",
    resendCode: "ارسال دوباره رمز",
    createAccountLink: "ساختن حساب",
    alreadyHaveAccount: "قبلاً حساب دارید",
    checkInbox: "صندوق ایمیل خود را برای رمز تایید ۶ رقمی بررسی کنید.",
    resendAvailable: "می‌توانید پس از {seconds} ثانیه دوباره ارسال کنید.",
    verificationResent: "رمز تایید جدید ارسال شد.",
    authenticationFailed: "احراز هویت ناموفق بود",
    couldNotResend: "رمز ارسال نشد",
    language: "زبان",
    english: "English",
    dari: "دری",
    classes: "صنف‌ها",
    students: "شاگردان",
    all: "همه",
    active: "فعال",
    archived: "بایگانی",
    classListEmpty: "هنوز صنفی ندارید",
    studentListEmpty: "هنوز شاگردی ندارید",
    addClass: "افزودن صنف",
    addStudent: "افزودن شاگرد",
    searchStudents: "جستجوی شاگردان",
    description: "توضیحات",
    className: "نام صنف",
    studentName: "نام شاگرد",
    phone: "شماره تماس",
    guardianName: "نام ولی",
    guardianPhone: "شماره ولی",
    status: "وضعیت",
    save: "ذخیره",
    edit: "ویرایش",
    delete: "حذف",
    cancel: "لغو",
    back: "برگشت",
    retry: "دوباره تلاش کنید",
    loading: "در حال بارگیری...",
    loadError: "این معلومات بارگیری نشد",
    createClass: "ساختن صنف",
    editClass: "ویرایش صنف",
    createStudent: "ساختن شاگرد",
    editStudent: "ویرایش شاگرد",
    classDetails: "جزئیات صنف",
    studentDetails: "جزئیات شاگرد",
    enrolledStudents: "شاگردان ثبت‌شده",
    enrolledClasses: "صنف‌های ثبت‌شده",
    noEnrolledStudents: "هیچ شاگردی ثبت نشده است",
    noEnrolledClasses: "هیچ صنفی ثبت نشده است",
    addStudentToClass: "افزودن شاگرد",
    remove: "حذف کردن",
    confirmDeleteClass: "این صنف حذف شود؟",
    confirmDeleteStudent: "این شاگرد حذف شود؟",
    deleteWarning: "این اقدام قابل برگشت نیست.",
    requiredName: "نام الزامی است",
    invalidPhone: "از ۷ تا ۱۵ رقم استفاده کنید و اختیاری + در ابتدا باشد",
    descriptionTooLong: "توضیحات نباید بیش از ۵۰۰ حرف باشد",
    saveError: "معلومات ذخیره نشد",
    deleteError: "معلومات حذف نشد",
    enrollmentError: "ثبت شاگرد در صنف تغییر نشد",
    saved: "ذخیره شد",
    deleted: "حذف شد",
    roster: "فهرست",
    signOutAccount: "خروج",
    profile: "حساب",
  },
} as const;

export type MessageKey = keyof typeof messages.en;

type LocalizationContextValue = {
  locale: Locale;
  isRTL: boolean;
  setLocale: (locale: Locale) => Promise<void>;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
  directionStyle: StyleProp<ViewStyle>;
  textStyle: StyleProp<TextStyle>;
  writingDirectionStyle: StyleProp<TextStyle>;
};

const LocalizationContext = createContext<LocalizationContextValue | null>(null);

export function LocalizationProvider({ children }: PropsWithChildren) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    I18nManager.allowRTL(true);
    void SecureStore.getItemAsync(LOCALE_KEY)
      .then((storedLocale) => {
        if (storedLocale === "en" || storedLocale === "fa") {
          setLocaleState(storedLocale);
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  const setLocale = async (nextLocale: Locale) => {
    setLocaleState(nextLocale);
    try {
      await SecureStore.setItemAsync(LOCALE_KEY, nextLocale);
    } catch (error) {
      console.error("Could not persist the selected language", error);
    }
  };

  const isRTL = locale === "fa";

  const value = useMemo<LocalizationContextValue>(() => {
    const translate = (
      key: MessageKey,
      values: Record<string, string | number> = {},
    ): string => {
      let translated: string = messages[locale][key];
      for (const [name, value] of Object.entries(values)) {
        translated = translated.replaceAll(`{${name}}`, String(value));
      }
      return translated;
    };

    return {
      locale,
      isRTL,
      setLocale,
      t: translate,
      directionStyle: { direction: isRTL ? "rtl" : "ltr" },
      textStyle: {
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      },
      writingDirectionStyle: {
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      },
    };
  }, [isRTL, locale]);

  if (isLoading) return null;

  return (
    <LocalizationContext.Provider value={value}>
      {children}
    </LocalizationContext.Provider>
  );
}

export function useLocalization(): LocalizationContextValue {
  const context = useContext(LocalizationContext);
  if (!context) {
    throw new Error("useLocalization must be used inside LocalizationProvider");
  }
  return context;
}
