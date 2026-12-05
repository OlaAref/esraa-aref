# Supabase email templates

Bilingual (English + Arabic) HTML emails for EsraaAref. Supabase allows one template per email type, so each file holds
both languages.

| File                  | Supabase template                             | Subject                                                              |
|-----------------------|-----------------------------------------------|----------------------------------------------------------------------|
| `confirm-signup.html` | Authentication → Emails → **Confirm sign up** | Confirm your EsraaAref account – أكّد حسابك في EsraaAref              |
| `reset-password.html` | Authentication → Emails → **Reset password**  | Reset your EsraaAref password – إعادة تعيين كلمة المرور في EsraaAref |

## Use

1. Set up **custom SMTP** first (Authentication → Emails → SMTP Settings). Supabase locks template editing without it.
2. Open the template, paste the file's HTML as the message body, set the subject, and save.
3. Keep `{{ .ConfirmationURL }}`: Supabase replaces it with the link.

The layout is table-based with inline styles so it renders in common mail clients. Dates in the copy (24 hours, 1 hour)
match Supabase's default link lifetimes; change the text if you change those settings.
