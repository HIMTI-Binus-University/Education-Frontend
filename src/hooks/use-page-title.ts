import { useEffect } from "react";

const siteTitle = "HIMTI Education";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | ${siteTitle}`;
    return () => {
      document.title = siteTitle;
    };
  }, [title]);
}
