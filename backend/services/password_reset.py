"""The "forgot your password" email (2027-01-01).

`send_reset` runs after the reply has gone out, and the reply is the same for
every address, so nobody can use the form to learn who has an account.
"""
import html
import logging
from typing import Optional

from backend.services import auth_service, email_service, error_report_service
from backend.services.email_templates import brand_img

log = logging.getLogger("password_reset")


def reset_email(link: Optional[str], bn: bool) -> tuple[str, str]:
    """(subject, html). ``link`` None = the account signs in with Google."""
    from backend.config import PUBLIC_SITE_URL

    if link:
        subject = "আপনার নতুন পাসওয়ার্ড দিন" if bn else "Set your new password"
        body = (
            "আপনার TopStockBD অ্যাকাউন্টের পাসওয়ার্ড বদলাতে নিচের বাটনে ট্যাপ করুন। লিংকটি 30 মিনিট কাজ করবে, একবারই।"
            if bn else
            "Tap the button to choose a new password for your TopStockBD account. The link works once, for 30 minutes."
        )
        button, url = ("নতুন পাসওয়ার্ড দিন" if bn else "Set a new password"), link
    else:
        subject = "আপনার অ্যাকাউন্টে Google দিয়ে সাইন ইন করুন" if bn else "Your account signs in with Google"
        body = (
            "আপনার অ্যাকাউন্টে আলাদা কোনো পাসওয়ার্ড নেই। সাইন ইন পেজে Google বাটনটি ব্যবহার করুন। পরে চাইলে প্রোফাইল থেকে পাসওয়ার্ড যোগ করতে পারবেন।"
            if bn else
            "Your account has no password of its own. Use the Google button on the sign-in page. You can add a password from your profile after that."
        )
        button, url = ("সাইন ইন করুন" if bn else "Sign in"), f"{PUBLIC_SITE_URL}/login"
    ignore = (
        "আপনি এটি না চেয়ে থাকলে ইমেইলটি উপেক্ষা করুন। আপনার অ্যাকাউন্টে কিছুই বদলায়নি।"
        if bn else
        "If you did not ask for this, you can ignore this email. Nothing on your account has changed."
    )
    out = (
        '<div style="background:#F1F4F8;padding:20px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">'
        '<div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D5DDE8;border-radius:12px;padding:24px">'
        f'<div style="font-size:15px;color:#16202D;font-weight:600">{brand_img()}TopStockBD</div>'
        f'<h1 style="font-size:22px;color:#16202D;margin:16px 0 10px">{html.escape(subject)}</h1>'
        f'<p style="font-size:15px;line-height:1.6;color:#16202D;margin:0">{html.escape(body)}</p>'
        f'<p style="margin:20px 0"><a href="{html.escape(url)}" '
        'style="display:inline-block;background:#1E5BB0;color:#FFFFFF;padding:12px 18px;border-radius:8px;'
        f'text-decoration:none;font-weight:600">{html.escape(button)}</a></p>'
        f'<p style="font-size:13px;line-height:1.6;color:#435064;margin:0">{html.escape(ignore)}</p>'
        "</div></div>"
    )
    return subject, out


def send_reset(email: str, lang: str) -> None:
    """Email the reset link to this address's account, if it has one."""
    from backend.config import PUBLIC_SITE_URL

    try:
        user = auth_service.find_user_by_email(email)
        if not user or not user.get("is_active"):
            return
        password_hash = user.get("password_hash")
        link = None
        if password_hash:
            # After "#": the token never reaches a server log or a Referer.
            token = auth_service.create_reset_token(user["user_id"], password_hash)
            link = f"{PUBLIC_SITE_URL}/reset-password#token={token}"
        elif not user.get("google_id"):
            return
        subject, body = reset_email(link, bn=lang != "en")
        email_service.send_transactional(user["email"], user.get("display_name"), subject, body, tags=["password-reset"])
    except Exception as exc:  # noqa: BLE001 — the reply is already out; the admins must hear of it
        log.exception("password reset email failed")
        error_report_service.swallowed(exc, "password-reset-email")
