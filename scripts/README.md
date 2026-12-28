# SEO
`gen-seo.mjs` يقرأ البيانات من Supabase (مفتاح القراءة العمومي) ويولّد صفحات HTML ثابتة
(joueuse, equipe, match, entraineur, actualite, classement, buteuses) + sitemap.xml + sitemap.html + llms.txt.
يشتغل كل ساعة عبر GitHub Actions (`.github/workflows/seo.yml`). لا تعدّل الملفات المولَّدة يدويا.
