import { LANGUAGE_NAMES, type Lang } from "@/lib/i18n/languages";
import { recovery } from "@/messages/recovery";

export function LanguageRetry({ lang, retry }: { lang: Lang; retry: () => void }) {
  return (
    <div role="alert" lang={lang}>
      <button type="button" className="min-h-12 rounded-xl bg-white px-3 text-green underline" onClick={retry}>
        {LANGUAGE_NAMES[lang]} · {recovery[lang][3]}
      </button>
    </div>
  );
}
