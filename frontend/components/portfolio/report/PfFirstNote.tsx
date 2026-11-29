"use client";

import { useEffect, useState } from "react";
import { IconClose, IconInfo } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";

const KEY = (uid: string) => `dsex.pf.openNote.${uid}`;

/**
 * A short note the first time a reader opens the portfolio page laid out
 * open (2026-11-30; the 2026-11-23 note had its own key): how the page
 * reads, in one sentence. Closed with ✕ and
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
          en="Your page now reads top to bottom: your money, a short summary, your shares, then why we say each thing. Everything is open; tap a share only to log a buy or a sale."
          bn="আপনার পেজ এখন ওপর থেকে নিচে পড়া যায়: আপনার টাকা, সংক্ষেপ, আপনার শেয়ার, তারপর প্রতিটি কথা কেন বলছি। সব খোলা আছে; শুধু কেনা বা বিক্রি লিখতে শেয়ারে চাপ দিন।"
        />
      </p>
      <button type="button" className="pf-first-x" onClick={close} aria-label={bn ? "বন্ধ করুন" : "Close"}>
        <IconClose size={16} />
      </button>
    </div>
  );
}
