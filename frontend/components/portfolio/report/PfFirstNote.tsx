"use client";

import { useEffect, useState } from "react";
import { IconClose, IconInfo } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";

const KEY = (uid: string) => `dsex.pf.tabsNote.${uid}`;

/**
 * A short note the first time a reader opens the portfolio page in three
 * tabs (2026-12-06; the 2026-11-23 and 11-30 notes had their own keys): what
 * each tab holds, in one sentence. Closed with ✕ and
 * remembered on the device; nothing shows before the device is read.
 */
export default function PfFirstNote({ uid }: { uid: string | null }) {
  const { bn } = useLang();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!uid) return;
    try {
      setShow(!localStorage.getItem(KEY(uid)));
    } catch {
      setShow(false);
    }
  }, [uid]);

  if (!show || !uid) return null;
  const close = () => {
    setShow(false);
    try {
      localStorage.setItem(KEY(uid), "1");
    } catch {
      /* private mode: it shows again next visit */
    }
  };
  return (
    <div className="pf-first pf-block" role="note">
      <span className="pf-first-icon" aria-hidden="true">
        <IconInfo size={16} />
      </span>
      <p>
        <T
          en="Your portfolio now has three tabs: Holdings for your money and shares, Check for our analysis, Activity for your records. Use “I bought” and “I sold” to keep your shares up to date."
          bn="পোর্টফোলিও এখন তিনটি ট্যাবে সাজানো: ‘শেয়ার’-এ আপনার টাকা ও শেয়ার, ‘যাচাই’-এ আমাদের বিশ্লেষণ, ‘হিসাব’-এ আপনার লেনদেন। শেয়ার কেনা বা বিক্রির পর ‘কিনেছি’ বা ‘বিক্রি করেছি’ চেপে হিসাব হালনাগাদ রাখুন।"
        />
      </p>
      <button type="button" className="pf-first-x" onClick={close} aria-label={bn ? "বন্ধ করুন" : "Close"}>
        <IconClose size={16} />
      </button>
    </div>
  );
}
