export const contributeAr = {
  title: 'ساهم في أرشيف PhDDZ',
  subtitle: 'شارك ملفات الامتحانات، أو أرسل رابط Drive أو طلبًا، أو كليهما معًا دون الحاجة لحساب.',
  requiresJavaScript: 'فعّل JavaScript لإرسال مساهمتك.',
  formAria: 'نموذج المساهمة',
  modeLabel: 'ماذا تريد أن ترسل؟',
  backToOptions: 'كل الخيارات',
  modes: {
    files: {
      label: 'ملفات فقط',
      description: 'PDF أو صور أو حزم ZIP'
    },
    note: {
      label: 'نص أو رابط',
      description: 'رابط Drive أو ملاحظة أو طلب'
    },
    both: {
      label: 'ملفات وملاحظة',
      description: 'إرفاق ملفات مع توضيح'
    }
  },
  filesLabel: 'الملفات',
  filesHint:
    'PDF أو JPG أو PNG أو WebP أو ZIP · حتى {{maxFiles}} ملفات، 25 ميغابايت لكل ملف (50 ميغابايت إجمالاً)',
  dropzoneTitle: 'اسحب الملفات وأفلتها هنا، أو اخترها من جهازك',
  chooseFiles: 'اختيار ملفات',
  fileInputAria: 'اختر ملفات للمساهمة',
  attachedCount_zero: '0 ملفات مرفقة',
  attachedCount_one: 'ملف واحد مرفق',
  attachedCount_two: 'ملفان مرفقان',
  attachedCount_few: '{{count}} ملفات مرفقة',
  attachedCount_many: '{{count}} ملفًا مرفقًا',
  attachedCount_other: '{{count}} ملف مرفق',
  totalSize: '{{size}} / 50 ميغابايت',
  removeFileAria: 'إزالة {{name}}',
  noteLabel: 'ملاحظات أو روابط أو طلب',
  notePlaceholder:
    'الصق رابط Google Drive، أو اذكر الجامعة والتخصص والسنة، أو اطلب امتحانًا أو حزمة دروس غير متوفرة...',
  noteCounter: '{{current}} / {{max}}',
  contributorLabel: 'اسمك أو معرّفك (اختياري)',
  contributorPlaceholder: 'مجهول',
  contributorHint: 'اتركه فارغًا للمساهمة كمجهول.',
  submitButton: 'إرسال المساهمة',
  submittingButton: 'جارٍ الإرسال...',
  errors: {
    title: 'تعذر إرسال المساهمة',
    missingFiles: 'أرفق ملفًا واحدًا على الأقل قبل الإرسال.',
    missingNote: 'اكتب ملاحظة أو رابطًا أو طلبًا قبل الإرسال.',
    missingBoth: 'أرفق ملفًا واحدًا على الأقل واكتب ملاحظة أو رابطًا قبل الإرسال.',
    unsupportedType: 'الملف "{{name}}" غير مدعوم. الصيغ المسموحة: PDF وJPG وPNG وWebP وZIP.',
    invalidFormat: 'الملف "{{name}}" لا يطابق مستند {{type}} صالحًا.',
    emptyFile: 'الملف "{{name}}" فارغ.',
    fileTooLarge: 'يتجاوز الملف "{{name}}" الحد الأقصى البالغ 25 ميغابايت لكل ملف.',
    tooManyFiles: 'يمكنك إرفاق ما يصل إلى {{maxFiles}} ملفات في كل مساهمة.',
    totalTooLarge: 'يتجاوز الحجم الإجمالي للملفات الحد الأقصى البالغ 50 ميغابايت.',
    rateLimited: 'تم إرسال عدد كبير من المساهمات من شبكتك. يرجى المحاولة لاحقًا.',
    retryAfter: 'تم إرسال عدد كبير من المساهمات من شبكتك. حاول مجددًا {{delay, relativetime}}.',
    generic: 'تعذر إرسال المساهمة. بياناتك ما زالت محفوظة، يرجى المحاولة مرة أخرى.'
  },
  success: {
    title: 'تم استلام مساهمتك',
    description: 'شكرًا لك. وصلت مساهمتك الآن إلى الصندوق الخاص بالمشرفين للمراجعة والتدقيق.',
    referenceLabel: 'رقم المرجع',
    contributorLabel: 'أُرسلت باسم',
    anonymousName: 'مجهول',
    filesSummary_zero: '0 ملفات مستلمة',
    filesSummary_one: 'ملف واحد مستلم',
    filesSummary_two: 'ملفان مستلمان',
    filesSummary_few: '{{count}} ملفات مستلمة',
    filesSummary_many: '{{count}} ملفًا مستلمًا',
    filesSummary_other: '{{count}} ملف مستلم',
    noteSummaryLabel: 'ملاحظتك',
    sendAnother: 'إرسال مساهمة أخرى',
    browseArchive: 'تصفح امتحانات الدكتوراه'
  }
} as const
