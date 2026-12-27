// Dashboard settings page.
const keys = ['title', 'subtitle', 'brand', 'contact', 'contactHint', 'name', 'tagline', 'logo', 'upload', 'reset', 'logoHint', 'phone', 'email', 'address', 'hours', 'save', 'saving', 'saved', 'badImage']
const make = (values) => Object.fromEntries(keys.map((k, i) => [`admin.settings.${k}`, values[i]]))

export default {
  en: make(['Settings', 'Your restaurant name, logo and contact details', 'Brand', 'Contact details', 'The customer chatbot gives these when someone asks how to reach you.', 'Restaurant name', 'Slogan', 'Logo', 'Choose a picture', 'Use default', 'A PNG with a transparent background looks best.', 'Phone', 'Email', 'Address', 'Opening hours', 'Save changes', 'Saving…', 'Saved', 'Choose a JPG, PNG, WebP or GIF picture under 15 MB.']),
  fr: make(['Paramètres', 'Nom, logo et coordonnées du restaurant', 'Identité', 'Coordonnées', 'Le chatbot les donne aux clients qui demandent à vous joindre.', 'Nom du restaurant', 'Slogan', 'Logo', 'Choisir une image', 'Par défaut', 'Un PNG à fond transparent rend le mieux.', 'Téléphone', 'E-mail', 'Adresse', "Horaires d'ouverture", 'Enregistrer', 'Enregistrement…', 'Enregistré', 'Choisissez une image JPG, PNG, WebP ou GIF de moins de 15 Mo.']),
  ar: make(['الإعدادات', 'اسم المطعم وشعاره وبيانات التواصل', 'الهوية', 'بيانات التواصل', 'يعطيها روبوت المحادثة للزبون عندما يسأل عن طريقة التواصل.', 'اسم المطعم', 'العبارة', 'الشعار', 'اختر صورة', 'الافتراضي', 'أفضل صيغة PNG بخلفية شفافة.', 'الهاتف', 'البريد الإلكتروني', 'العنوان', 'ساعات العمل', 'حفظ التغييرات', 'جارٍ الحفظ…', 'تم الحفظ', 'اختر صورة JPG أو PNG أو WebP أو GIF أقل من 15 ميغابايت.']),
}
