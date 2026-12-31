/**
 * Données de libellés des exports (fr | en | es | ar). Format compact : une ligne par clé,
 * `clé|français|anglais|espagnol|arabe`. Complétude vérifiée par `tests/unit/exports/labels.test.ts`.
 */
import type { Labels } from "./types";

const parse = (table: string): Readonly<Record<string, Labels>> => {
  const out: Record<string, Labels> = {};
  for (const line of table.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [key, fr, en, es, ar] = trimmed.split("|").map((s) => s.trim());
    if (!key || !fr || !en || !es || !ar) throw new Error(`[exports] ligne de libellés invalide : ${trimmed}`);
    out[key] = { fr, en, es, ar };
  }
  return out;
};

export const KEY_LABELS = parse(`
taxableBase|Base taxable|Taxable base|Base imponible|الوعاء الخاضع
exemptBase|Base exonérée|Exempt base|Base exenta|الوعاء المعفى
vatCollected|TVA collectée|Output VAT|IVA repercutido|الضريبة المحصلة
vatDeductibleGoods|TVA déductible ABS|Input VAT goods|IVA soportado bienes|ضريبة السلع القابلة للخصم
vatDeductibleAssets|TVA déductible immo|Input VAT assets|IVA soportado immo|ضريبة الأصول القابلة للخصم
vatNetDue|TVA nette due|Net VAT due|IVA neto a ingresar|صافي الضريبة المستحقة
vatCredit|Crédit TVA|VAT credit|Crédito IVA|رصيد الضريبة
totalDebit|Total débit|Total debit|Total debe|إجمالي المدين
totalCredit|Total crédit|Total credit|Total haber|إجمالي الدائن
sourceId|ID source|Source ID|ID origen|معرّف المصدر
startDate|Date de début|Start date|Fecha de inicio|تاريخ البداية
endDate|Date de fin|End date|Fecha de fin|تاريخ النهاية
entryNumber|N° écriture|Entry number|N.º asiento|رقم القيد
entryDate|Date écriture|Entry date|Fecha asiento|تاريخ القيد
pieceDate|Date pièce|Piece date|Fecha documento|تاريخ المستند
validationDate|Date validation|Validation date|Fecha validación|تاريخ الاعتماد
entryHash|Empreinte SHA-256|SHA-256 hash|Huella SHA-256|بصمة SHA-256
fecSha256|Empreinte FEC|FEC SHA-256|Huella FEC|بصمة FEC
regime|Régime TVA|VAT regime|Régimen IVA|نظام الضريبة
taxableBaseMinor|Base taxable|Taxable base|Base imponible|الوعاء الخاضع
exemptBaseMinor|Base exonérée|Exempt base|Base exenta|الوعاء المعفى
vatCollectedMinor|TVA collectée|Output VAT|IVA repercutido|الضريبة المحصلة
vatDeductibleGoodsMinor|TVA déductible ABS|Input VAT goods|IVA soportado bienes|ضريبة السلع القابلة للخصم
vatDeductibleAssetsMinor|TVA déductible immo|Input VAT assets|IVA soportado immo|ضريبة الأصول القابلة للخصم
vatNetDueMinor|TVA nette due|Net VAT due|IVA neto a ingresar|صافي الضريبة المستحقة
vatCreditMinor|Crédit TVA|VAT credit|Crédito IVA|رصيد الضريبة
filedAt|Déclarée le|Filed at|Presentada el|تاريخ التصريح
entryCount|Écritures|Entries|Asientos|القيود
totalDebitMinor|Total débit|Total debit|Total debe|إجمالي المدين
totalCreditMinor|Total crédit|Total credit|Total haber|إجمالي الدائن
validationStatus|Conformité LPF|LPF status|Estado LPF|حالة LPF
encoding|Encodage|Encoding|Codificación|الترميز
errorCode|Code erreur|Error code|Código de error|رمز الخطأ
errorMessage|Message d'erreur|Error message|Mensaje de error|رسالة الخطأ
sourceModule|Module source|Source module|Módulo origen|الوحدة المصدر
counterpartySiret|SIRET tiers|Counterparty SIRET|SIRET tercero|رقم SIRET للطرف المقابل
counterpartyPaId|PA destinataire|Counterparty PA ID|ID PA tercero|معرّف منصة الطرف المقابل
archiveStorageKey|Clé d'archive probante|Archive storage key|Clave de archivo|مفتاح الأرشيف الثبوتي
archiveSealedAt|Scellé le|Archive sealed at|Sellado el|تاريخ الختم
validatedBy|Validé par|Validated by|Validado por|معتمد من طرف
validatedAt|Validé le|Validated at|Validado el|تاريخ الاعتماد
transmittedAt|Transmis à la PA le|Transmitted at|Transmitido el|تاريخ الإرسال للمنصة
vatBreakdown|Ventilation TVA|VAT breakdown|Desglose IVA|تفصيل الضريبة
direction|Sens|Direction|Sentido|الاتجاه
documentType|Type de document|Document type|Tipo de documento|نوع المستند
lifecycleStatus|Statut AFNOR|AFNOR status|Estado AFNOR|حالة AFNOR
counterpartySiren|SIREN tiers|Counterparty SIREN|SIREN tercero|رقم SIREN للطرف المقابل
payloadSha256|Empreinte SHA-256|SHA-256 hash|Huella SHA-256|بصمة SHA-256
batchId|Lot (id)|Batch (id)|Lote (id)|الدفعة (معرّف)
flowType|Type de flux|Flow type|Tipo de flujo|نوع التدفق
frequency|Fréquence|Frequency|Frecuencia|الوتيرة
periodStart|Début de période|Period start|Inicio de período|بداية الفترة
periodEnd|Fin de période|Period end|Fin de período|نهاية الفترة
transactionCount|Nombre d'opérations|Transaction count|Número de operaciones|عدد المعاملات
profile|Profil Factur-X|Factur-X profile|Perfil Factur-X|ملف Factur-X
submittedAt|Transmis le|Submitted at|Enviado el|تاريخ الإرسال
withdrawalExempt|Exempté rétractation|Withdrawal exempt|Exento desistimiento|معفى من الانسحاب
withdrawalExemptReason|Motif exemption rétractation|Withdrawal exempt reason|Motivo exención desistimiento|سبب الإعفاء من الانسحاب
sellerSiren|SIREN vendeur|Seller SIREN|SIREN vendedor|رقم SIREN للبائع
customerSiren|SIREN client|Customer SIREN|SIREN cliente|رقم SIREN للعميل
deliveryAddress|Adresse de livraison|Delivery address|Dirección de entrega|عنوان التسليم
operationNature|Nature de opération|Operation nature|Naturaleza de operación|طبيعة العملية
vatOnDebits|TVA sur les débits|VAT on debits|IVA sobre débitos|ضريبة على المدين
acceptedAnswers|Réponses acceptées|Accepted answers|Respuestas aceptadas|الإجابات المقبولة
acceptedPostId|Réponse acceptée (id)|Accepted answer (id)|Respuesta aceptada (id)|الإجابة المقبولة (معرّف)
account|Compte|Account|Cuenta|الحساب
accountLabel|Libellé du compte|Account label|Nombre de la cuenta|اسم الحساب
accountNumber|Numéro de compte|Account number|Número de cuenta|رقم الحساب
action|Action|Action|Acción|الإجراء
actions|Actions|Actions|Acciones|الإجراءات
active|Actif|Active|Activo|نشط
adId|Annonce (id)|Ad (id)|Anuncio (id)|الإعلان (معرّف)
adTitle|Titre de l'annonce|Ad title|Título del anuncio|عنوان الإعلان
address|Adresse|Address|Dirección|العنوان
addressLine1|Adresse (ligne 1)|Address line 1|Dirección (línea 1)|العنوان (السطر 1)
addressLine2|Adresse (ligne 2)|Address line 2|Dirección (línea 2)|العنوان (السطر 2)
adjustment|Ajustement|Adjustment|Ajuste|التسوية
adminNote|Note interne|Internal note|Nota interna|ملاحظة داخلية
allocated|Montant affecté|Allocated amount|Importe asignado|المبلغ المخصص
allowReviews|Avis autorisés|Reviews allowed|Reseñas permitidas|التقييمات مسموحة
amount|Montant|Amount|Importe|المبلغ
approvalRequestId|Demande d'approbation (id)|Approval request (id)|Solicitud de aprobación (id)|طلب الموافقة (معرّف)
approvedAt|Approuvé le|Approved at|Aprobado el|تاريخ الموافقة
approvedBy|Approuvé par|Approved by|Aprobado por|وافق عليه
attempts|Tentatives|Attempts|Intentos|المحاولات
authorId|Auteur (id)|Author (id)|Autor (id)|المؤلف (معرّف)
autoMatchedCount|Rapprochés automatiquement|Auto-matched|Conciliados automáticamente|المطابقة تلقائياً
automatic|Automatique|Automatic|Automático|تلقائي
automationMode|Mode d'automatisation|Automation mode|Modo de automatización|وضع الأتمتة
auxAccount|Compte auxiliaire|Subsidiary account|Cuenta auxiliar|الحساب الفرعي
auxLabel|Libellé auxiliaire|Subsidiary label|Nombre auxiliar|اسم الحساب الفرعي
available|Disponible|Available|Disponible|متاح
balance|Solde|Balance|Saldo|الرصيد
bankAccountId|Compte bancaire (id)|Bank account (id)|Cuenta bancaria (id)|الحساب المصرفي (معرّف)
bankCode|Code banque|Bank code|Código bancario|رمز البنك
bankName|Banque|Bank|Banco|البنك
bankReference|Référence bancaire|Bank reference|Referencia bancaria|المرجع المصرفي
bankTotal|Montant bancaire|Bank amount|Importe bancario|المبلغ المصرفي
banned|Banni|Banned|Bloqueado|محظور
baseAmount|Montant en devise de base|Base currency amount|Importe en moneda base|المبلغ بالعملة الأساسية
baseCurrency|Devise de base|Base currency|Moneda base|العملة الأساسية
baseRate|Taux de conversion|Conversion rate|Tipo de conversión|سعر التحويل
bic|BIC|BIC|BIC|رمز BIC
body|Texte|Body|Texto|النص
bookingDate|Date d'opération|Booking date|Fecha de operación|تاريخ العملية
buyerId|Acheteur (id)|Buyer (id)|Comprador (id)|المشتري (معرّف)
cancelAtPeriodEnd|Résiliation en fin de période|Cancel at period end|Cancelar al final del periodo|الإلغاء في نهاية الفترة
cancelledAt|Annulé le|Cancelled at|Cancelado el|تاريخ الإلغاء
capacity|Capacité|Capacity|Capacidad|السعة
carrier|Transporteur|Carrier|Transportista|شركة النقل
category|Catégorie|Category|Categoría|الفئة
categoryId|Catégorie (id)|Category (id)|Categoría (id)|الفئة (معرّف)
certificate|Certificat|Certificate|Certificado|شهادة
city|Ville|City|Ciudad|المدينة
clickedId|Résultat cliqué (id)|Clicked result (id)|Resultado pulsado (id)|النتيجة المنقورة (معرّف)
clickedPosition|Position cliquée|Clicked position|Posición pulsada|الموضع المنقور
closedAt|Clôturé le|Closed at|Cerrado el|تاريخ الإغلاق
closingBalance|Solde de clôture|Closing balance|Saldo de cierre|الرصيد الختامي
code|Code|Code|Código|الرمز
color|Couleur|Color|Color|اللون
comment|Commentaire|Comment|Comentario|التعليق
commentStatus|Commentaires|Comments|Comentarios|التعليقات
companyId|Société (id)|Company (id)|Empresa (id)|الشركة (معرّف)
companyName|Société|Company|Empresa|الشركة
condition|État|Condition|Estado|الحالة
conditions|Conditions|Conditions|Condiciones|الشروط
confirmedAt|Confirmé le|Confirmed at|Confirmado el|تاريخ التأكيد
contactId|Contact (id)|Contact (id)|Contacto (id)|جهة الاتصال (معرّف)
content|Contenu|Content|Contenido|المحتوى
continuityDelta|Écart de continuité|Continuity gap|Diferencia de continuidad|فجوة الاستمرارية
continuityStatus|Continuité|Continuity|Continuidad|الاستمرارية
counterpartyIban|IBAN de la contrepartie|Counterparty IBAN|IBAN de la contraparte|IBAN الطرف المقابل
counterpartyName|Contrepartie|Counterparty|Contraparte|الطرف المقابل
country|Pays|Country|País|البلد
countryCode|Code pays|Country code|Código de país|رمز البلد
courseId|Cours (id)|Course (id)|Curso (id)|الدورة (معرّف)
courseTitle|Cours|Course|Curso|الدورة
coverImageId|Image de couverture (id)|Cover image (id)|Imagen de portada (id)|صورة الغلاف (معرّف)
createdAt|Créé le|Created at|Creado el|تاريخ الإنشاء
createdBy|Créé par|Created by|Creado por|أنشأه
credit|Crédit|Credit|Haber|دائن
credited|Montant crédité|Credited amount|Importe abonado|المبلغ المضاف
crmCompanyId|Société CRM (id)|CRM company (id)|Empresa CRM (id)|شركة CRM (معرّف)
crmContactId|Contact CRM (id)|CRM contact (id)|Contacto CRM (id)|جهة اتصال CRM (معرّف)
csvProfileId|Profil CSV (id)|CSV profile (id)|Perfil CSV (id)|ملف CSV (معرّف)
currency|Devise|Currency|Moneda|العملة
currentPeriodEnd|Fin de période en cours|Current period end|Fin del periodo actual|نهاية الفترة الحالية
custom|Personnalisé|Custom|Personalizado|مخصص
customerAddress|Adresse du client|Customer address|Dirección del cliente|عنوان العميل
customerCountry|Pays du client|Customer country|País del cliente|بلد العميل
customerEmail|E-mail du client|Customer email|Correo del cliente|بريد العميل
customerName|Client|Customer|Cliente|العميل
customerNote|Note du client|Customer note|Nota del cliente|ملاحظة العميل
customerPhone|Téléphone du client|Customer phone|Teléfono del cliente|هاتف العميل
customerType|Type de client|Customer type|Tipo de cliente|نوع العميل
customerUserId|Compte client (id)|Customer account (id)|Cuenta del cliente (id)|حساب العميل (معرّف)
customerVatNumber|N° TVA du client|Customer VAT number|NIF-IVA del cliente|الرقم الضريبي للعميل
data|Données|Data|Datos|البيانات
date|Date|Date|Fecha|التاريخ
daysOverdue|Jours de retard|Days overdue|Días de retraso|أيام التأخير
debit|Débit|Debit|Debe|مدين
decidedAt|Décidé le|Decided at|Decidido el|تاريخ القرار
defaultFormat|Format par défaut|Default format|Formato predeterminado|الصيغة الافتراضية
deliveredAt|Livré le|Delivered at|Entregado el|تاريخ التسليم
delta|Quantité (±)|Quantity (±)|Cantidad (±)|الكمية (±)
deposit|Acompte|Deposit|Depósito|العربون
depositCurrency|Devise de l'acompte|Deposit currency|Moneda del depósito|عملة العربون
depositPaidAt|Acompte payé le|Deposit paid at|Depósito pagado el|تاريخ دفع العربون
description|Description|Description|Descripción|الوصف
discountPercent|Remise|Discount|Descuento|الخصم
documentId|Document (id)|Document (id)|Documento (id)|المستند (معرّف)
documentNumber|N° de document|Document number|N.º de documento|رقم المستند
documents|Documents|Documents|Documentos|المستندات
doneAt|Terminé le|Done at|Hecho el|تاريخ الإنجاز
dueAt|Échéance|Due at|Vencimiento|تاريخ الاستحقاق
dueDate|Date d'échéance|Due date|Fecha de vencimiento|تاريخ الاستحقاق
duplicateCount|Doublons|Duplicates|Duplicados|المكررات
durationHours|Durée (heures)|Duration (hours)|Duración (horas)|المدة (ساعات)
durationMinutes|Durée (minutes)|Duration (minutes)|Duración (minutos)|المدة (دقائق)
email|E-mail|Email|Correo electrónico|البريد الإلكتروني
emailVerified|E-mail vérifié|Email verified|Correo verificado|البريد موثق
endToEndId|Référence de bout en bout|End-to-end reference|Referencia de extremo a extremo|المرجع الشامل
endsAt|Fin|Ends at|Fin|الانتهاء
entryId|Écriture (id)|Entry (id)|Asiento (id)|القيد (معرّف)
error|Erreur|Error|Error|الخطأ
exchangeRate|Taux de change|Exchange rate|Tipo de cambio|سعر الصرف
exchangeRateDate|Date du taux de change|Exchange rate date|Fecha del tipo de cambio|تاريخ سعر الصرف
executedAt|Exécuté le|Executed at|Ejecutado el|تاريخ التنفيذ
expectedCloseDate|Clôture prévue|Expected close date|Cierre previsto|تاريخ الإغلاق المتوقع
expectedDate|Date prévue|Expected date|Fecha prevista|التاريخ المتوقع
expiresAt|Expire le|Expires at|Caduca el|تاريخ الانتهاء
exportId|Lot (id)|Batch (id)|Lote (id)|الدفعة (معرّف)
externalId|Identifiant externe|External ID|Identificador externo|المعرّف الخارجي
failedAt|Échoué le|Failed at|Fallido el|تاريخ الفشل
failureReason|Motif d'échec|Failure reason|Motivo del fallo|سبب الفشل
featuredImageId|Image à la une (id)|Featured image (id)|Imagen destacada (id)|الصورة المميزة (معرّف)
fileName|Fichier|File|Archivo|الملف
filename|Nom du fichier|File name|Nombre del archivo|اسم الملف
firstName|Prénom|First name|Nombre|الاسم الأول
folderId|Dossier (id)|Folder (id)|Carpeta (id)|المجلد (معرّف)
foreign|Montant en devise|Foreign amount|Importe en divisa|المبلغ بالعملة الأجنبية
foreignCurrency|Devise étrangère|Foreign currency|Divisa|العملة الأجنبية
formId|Formulaire (id)|Form (id)|Formulario (id)|النموذج (معرّف)
formName|Formulaire|Form|Formulario|النموذج
format|Format|Format|Formato|الصيغة
formationId|Formation (id)|Program (id)|Formación (id)|البرنامج (معرّف)
formationTitle|Formation|Program|Formación|البرنامج
forumId|Forum (id)|Forum (id)|Foro (id)|المنتدى (معرّف)
fromDate|Du|From|Desde|من
gross|Montant TTC|Gross amount|Importe bruto|المبلغ الإجمالي
grossBase|TTC en devise de base|Gross (base currency)|Bruto (moneda base)|الإجمالي (العملة الأساسية)
guestEmail|E-mail de l'invité|Guest email|Correo del invitado|بريد الزائر
guestName|Nom de l'invité|Guest name|Nombre del invitado|اسم الزائر
height|Hauteur|Height|Altura|الارتفاع
helpfulCount|Votes « utile »|Helpful votes|Votos «útil»|أصوات «مفيد»
hitCount|Déclenchements|Hits|Activaciones|مرات التطبيق
iban|IBAN|IBAN|IBAN|IBAN
icon|Icône|Icon|Icono|الأيقونة
id|Identifiant|ID|Identificador|المعرّف
importId|Import (id)|Import (id)|Importación (id)|الاستيراد (معرّف)
insertedCount|Lignes insérées|Inserted rows|Filas insertadas|الصفوف المدرجة
inspectedAt|Inspecté le|Inspected at|Inspeccionado el|تاريخ الفحص
inspectedBy|Inspecté par|Inspected by|Inspeccionado por|فحصه
interval|Périodicité|Interval|Periodicidad|الدورية
intervalCount|Nombre de périodes|Interval count|Número de periodos|عدد الفترات
inventoryCountId|Inventaire (id)|Stock count (id)|Inventario (id)|الجرد (معرّف)
invoiceId|Facture (id)|Invoice (id)|Factura (id)|الفاتورة (معرّف)
ipAddress|Adresse IP|IP address|Dirección IP|عنوان IP
isEdited|Modifié|Edited|Editado|معدّل
isFeatured|Mis en avant|Featured|Destacado|مميز
isMobile|À domicile|Mobile|A domicilio|متنقل
isPrivate|Privé|Private|Privado|خاص
isRecommended|Recommandé|Recommended|Recomendado|موصى به
isSticky|Épinglé|Sticky|Fijado|مثبت
issueDate|Date d'émission|Issue date|Fecha de emisión|تاريخ الإصدار
itemId|Article (id)|Item (id)|Artículo (id)|الصنف (معرّف)
jobTitle|Fonction|Job title|Cargo|المسمى الوظيفي
journalCode|Code journal|Journal code|Código de diario|رمز اليومية
journalLabel|Journal|Journal|Diario|اليومية
karma|Karma|Karma|Karma|النقاط
kind|Type|Type|Tipo|النوع
label|Libellé|Label|Etiqueta|التسمية
lastClosingBalance|Dernier solde de clôture|Last closing balance|Último saldo de cierre|آخر رصيد ختامي
lastClosingDate|Dernière date de clôture|Last closing date|Última fecha de cierre|آخر تاريخ إغلاق
lastError|Dernière erreur|Last error|Último error|آخر خطأ
lastHitAt|Dernier déclenchement|Last hit|Última activación|آخر تطبيق
lastName|Nom|Last name|Apellidos|اسم العائلة
lastPostAt|Dernier message|Last post|Último mensaje|آخر مشاركة
lastSequence|Dernière séquence|Last sequence|Última secuencia|آخر تسلسل
ledgerAccount|Compte comptable|Ledger account|Cuenta contable|الحساب المحاسبي
lessonTitle|Leçon|Lesson|Lección|الدرس
lettering|Lettrage|Matching code|Punteo|رمز المطابقة
letteringCode|Code de lettrage|Matching code|Código de punteo|رمز المطابقة
letteringDate|Date de lettrage|Matching date|Fecha de punteo|تاريخ المطابقة
level|Niveau|Level|Nivel|المستوى
lifecycle|Cycle de vie|Lifecycle|Ciclo de vida|دورة الحياة
lineCount|Lignes|Lines|Líneas|البنود
lineTotal|Total de la ligne|Line total|Total de la línea|إجمالي البند
locale|Langue|Language|Idioma|اللغة
locked|Verrouillé|Locked|Bloqueado|مقفل
lostReason|Motif de perte|Lost reason|Motivo de pérdida|سبب الخسارة
lowStockThreshold|Seuil de stock bas|Low stock threshold|Umbral de existencias bajas|حد المخزون المنخفض
matchStatus|Rapprochement|Matching|Conciliación|المطابقة
matched|Montant rapproché|Matched amount|Importe conciliado|المبلغ المطابق
maxParticipants|Participants max.|Max participants|Participantes máx.|الحد الأقصى للمشاركين
mergedCount|Fusionnées|Merged|Fusionadas|المدمجة
metadata|Métadonnées|Metadata|Metadatos|البيانات الوصفية
method|Moyen de paiement|Payment method|Método de pago|طريقة الدفع
mimeType|Type MIME|MIME type|Tipo MIME|نوع MIME
mode|Mode|Mode|Modo|الوضع
moderatedAt|Modéré le|Moderated at|Moderado el|تاريخ الإشراف
moderationStatus|Modération|Moderation|Moderación|الإشراف
module|Module|Module|Módulo|الوحدة
name|Nom|Name|Nombre|الاسم
namespace|Domaine|Namespace|Ámbito|النطاق
net|Montant HT|Net amount|Importe neto|المبلغ الصافي
netBase|HT en devise de base|Net (base currency)|Neto (moneda base)|الصافي (العملة الأساسية)
note|Note|Note|Nota|ملاحظة
notes|Notes|Notes|Notas|ملاحظات
number|Numéro|Number|Número|الرقم
onHand|Stock disponible|On hand|Existencias|المخزون المتوفر
openingBalance|Solde d'ouverture|Opening balance|Saldo de apertura|الرصيد الافتتاحي
openingBalanceDate|Date du solde d'ouverture|Opening balance date|Fecha del saldo de apertura|تاريخ الرصيد الافتتاحي
opportunityId|Opportunité (id)|Opportunity (id)|Oportunidad (id)|الفرصة (معرّف)
orderId|Commande (id)|Order (id)|Pedido (id)|الطلب (معرّف)
orderNumber|N° de commande|Order number|N.º de pedido|رقم الطلب
orgRole|Rôle dans l'organisation|Organization role|Rol en la organización|الدور في المؤسسة
origin|Origine|Origin|Origen|المصدر
originalAmount|Montant d'origine|Original amount|Importe original|المبلغ الأصلي
originalCurrency|Devise d'origine|Original currency|Moneda original|العملة الأصلية
ossRegistered|Guichet unique (OSS)|OSS registered|Ventanilla única (OSS)|مسجل في الشباك الموحد
outcome|Résultat|Outcome|Resultado|النتيجة
ownerId|Responsable (id)|Owner (id)|Responsable (id)|المسؤول (معرّف)
paid|Montant payé|Paid amount|Importe pagado|المبلغ المدفوع
paidAt|Payé le|Paid at|Pagado el|تاريخ الدفع
parentId|Parent (id)|Parent (id)|Padre (id)|الأصل (معرّف)
partySize|Nombre de personnes|Party size|Número de personas|عدد الأشخاص
paymentCount|Nombre de paiements|Payment count|Número de pagos|عدد المدفوعات
paymentDueAt|Paiement dû le|Payment due at|Pago debido el|موعد الدفع
paymentId|Paiement (id)|Payment (id)|Pago (id)|الدفعة (معرّف)
paymentTermDays|Délai de paiement (jours)|Payment terms (days)|Plazo de pago (días)|مهلة الدفع (أيام)
period|Période|Period|Periodo|الفترة
phone|Téléphone|Phone|Teléfono|الهاتف
pieceRef|Pièce|Voucher|Justificante|المستند المرجعي
pinned|Épinglé|Pinned|Fijado|مثبت
planId|Formule (id)|Plan (id)|Plan (id)|الخطة (معرّف)
planName|Formule|Plan|Plan|الخطة
policyId|Politique (id)|Policy (id)|Política (id)|السياسة (معرّف)
position|Position|Position|Posición|الترتيب
postId|Article (id)|Post (id)|Artículo (id)|المقال (معرّف)
postalCode|Code postal|Postal code|Código postal|الرمز البريدي
postcode|Code postal|Postcode|Código postal|الرمز البريدي
posts|Messages|Posts|Mensajes|المشاركات
price|Prix|Price|Precio|السعر
priceId|Prix (id)|Price (id)|Precio (id)|السعر (معرّف)
priceKind|Type de prix|Price type|Tipo de precio|نوع السعر
probability|Probabilité|Probability|Probabilidad|الاحتمال
productId|Produit (id)|Product (id)|Producto (id)|المنتج (معرّف)
productTitle|Produit|Product|Producto|المنتج
provider|Prestataire|Provider|Proveedor|المزوّد
providerId|Prestataire (id)|Provider (id)|Proveedor (id)|المزوّد (معرّف)
providerInvoiceId|Facture du prestataire (id)|Provider invoice (id)|Factura del proveedor (id)|فاتورة المزوّد (معرّف)
providerItemId|Article prestataire (id)|Provider item (id)|Artículo del proveedor (id)|عنصر المزوّد (معرّف)
providerProductId|Produit prestataire (id)|Provider product (id)|Producto del proveedor (id)|منتج المزوّد (معرّف)
providerRefundId|Remboursement prestataire (id)|Provider refund (id)|Reembolso del proveedor (id)|استرداد المزوّد (معرّف)
providerSubscriptionId|Abonnement prestataire (id)|Provider subscription (id)|Suscripción del proveedor (id)|اشتراك المزوّد (معرّف)
provisional|Provisoire|Provisional|Provisional|مؤقت
publishedAt|Publié le|Published at|Publicado el|تاريخ النشر
quantity|Quantité|Quantity|Cantidad|الكمية
query|Requête|Query|Consulta|الاستعلام
quoteId|Devis (id)|Quote (id)|Presupuesto (id)|عرض السعر (معرّف)
ratePercent|Taux|Rate|Tipo|النسبة
rating|Note|Rating|Valoración|التقييم
ratingAverage100|Note moyenne (×100)|Average rating (×100)|Valoración media (×100)|متوسط التقييم (×100)
ratingCount|Nombre d'avis|Review count|Número de reseñas|عدد التقييمات
readAt|Lu le|Read at|Leído el|تاريخ القراءة
reason|Motif|Reason|Motivo|السبب
receivedAt|Reçu le|Received at|Recibido el|تاريخ الاستلام
receivedBy|Reçu par|Received by|Recibido por|استلمه
receivedQuantity|Quantité reçue|Received quantity|Cantidad recibida|الكمية المستلمة
recipientName|Destinataire|Recipient|Destinatario|المستلم
reconciliationId|Rapprochement (id)|Reconciliation (id)|Conciliación (id)|التسوية (معرّف)
reference|Référence|Reference|Referencia|المرجع
refund|Remboursement|Refund|Reembolso|المبلغ المسترد
refundAttempts|Tentatives de remboursement|Refund attempts|Intentos de reembolso|محاولات الاسترداد
refundId|Remboursement (id)|Refund (id)|Reembolso (id)|الاسترداد (معرّف)
remaining|Reste à payer (unités mineures)|Remaining (minor units)|Pendiente (unidades menores)|المتبقي (الوحدات الصغرى)
reminderLevel|Niveau de relance|Reminder level|Nivel de recordatorio|مستوى التذكير
renewCount|Renouvellements|Renewals|Renovaciones|مرات التجديد
renewedAt|Renouvelé le|Renewed at|Renovado el|تاريخ التجديد
replyCount|Réponses|Replies|Respuestas|الردود
reporterId|Auteur du signalement (id)|Reporter (id)|Denunciante (id)|المبلّغ (معرّف)
reputation|Réputation|Reputation|Reputación|السمعة
requestedBy|Demandé par|Requested by|Solicitado por|طلبه
requestedExecutionDate|Date d'exécution demandée|Requested execution date|Fecha de ejecución solicitada|تاريخ التنفيذ المطلوب
resolvedAt|Résolu le|Resolved at|Resuelto el|تاريخ الحل
resolvedBy|Résolu par|Resolved by|Resuelto por|حلّه
resource|Ressource|Resource|Recurso|المورد
resourceId|Ressource (id)|Resource (id)|Recurso (id)|المورد (معرّف)
resourceType|Type de ressource|Resource type|Tipo de recurso|نوع المورد
results|Résultats|Results|Resultados|النتائج
returnReason|Motif de retour|Return reason|Motivo de devolución|سبب الإرجاع
reversalReason|Motif d'annulation|Reversal reason|Motivo de anulación|سبب العكس
reversedAt|Annulé le|Reversed at|Anulado el|تاريخ العكس
reversedBy|Annulé par|Reversed by|Anulado por|عكسه
revokeNote|Note de levée|Revocation note|Nota de revocación|ملاحظة الإلغاء
revokedAt|Levée le|Revoked at|Revocado el|تاريخ الإلغاء
revokedBy|Levée par|Revoked by|Revocado por|ألغاه
role|Rôle|Role|Rol|الدور
ruleId|Règle (id)|Rule (id)|Regla (id)|القاعدة (معرّف)
salesDocumentId|Document de vente (id)|Sales document (id)|Documento de venta (id)|مستند البيع (معرّف)
score|Score|Score|Puntuación|النقاط
sellerCountry|Pays du vendeur|Seller country|País del vendedor|بلد البائع
sellerId|Vendeur (id)|Seller (id)|Vendedor (id)|البائع (معرّف)
sentAt|Envoyé le|Sent at|Enviado el|تاريخ الإرسال
sentBy|Envoyé par|Sent by|Enviado por|أرسله
seoScore|Score SEO|SEO score|Puntuación SEO|نقاط SEO
sepaExportId|Lot SEPA (id)|SEPA batch (id)|Lote SEPA (id)|دفعة SEPA (معرّف)
sepaName|Nom SEPA|SEPA name|Nombre SEPA|اسم SEPA
sequence|Séquence|Sequence|Secuencia|التسلسل
serviceId|Service (id)|Service (id)|Servicio (id)|الخدمة (معرّف)
sha256|Empreinte SHA-256|SHA-256 checksum|Huella SHA-256|بصمة SHA-256
shipmentId|Expédition (id)|Shipment (id)|Envío (id)|الشحنة (معرّف)
shippedAt|Expédié le|Shipped at|Enviado el|تاريخ الشحن
shipping|Frais de port|Shipping|Gastos de envío|رسوم الشحن
shippingMethod|Mode de livraison|Shipping method|Método de envío|طريقة الشحن
siteId|Site (id)|Site (id)|Sitio (id)|الموقع (معرّف)
size|Taille (octets)|Size (bytes)|Tamaño (bytes)|الحجم (بايت)
sizeBytes|Taille (octets)|Size (bytes)|Tamaño (bytes)|الحجم (بايت)
sku|Référence (SKU)|SKU|Referencia (SKU)|رمز المنتج (SKU)
slotMinutes|Créneau (minutes)|Slot (minutes)|Franja (minutos)|الفترة (دقائق)
slug|Identifiant d'URL|Slug|Slug|المعرّف في الرابط
soldAt|Vendu le|Sold at|Vendido el|تاريخ البيع
sortOrder|Ordre|Sort order|Orden|الترتيب
source|Source|Source|Origen|المصدر
sourceDocumentId|Document d'origine (id)|Source document (id)|Documento de origen (id)|المستند الأصلي (معرّف)
sourceInvoiceId|Facture d'origine (id)|Source invoice (id)|Factura de origen (id)|الفاتورة الأصلية (معرّف)
startsAt|Début|Starts at|Inicio|البداية
statementCount|Relevés|Statements|Extractos|الكشوف
statementId|Relevé (id)|Statement (id)|Extracto (id)|الكشف (معرّف)
status|Statut|Status|Estado|الحالة
stockShortage|Rupture de stock|Stock shortage|Falta de existencias|نقص المخزون
subject|Objet|Subject|Asunto|الموضوع
succeededAt|Réussi le|Succeeded at|Completado el|تاريخ النجاح
supplierId|Fournisseur (id)|Supplier (id)|Proveedor (id)|المورد (معرّف)
supplierInvoiceNumber|N° de facture fournisseur|Supplier invoice number|N.º de factura del proveedor|رقم فاتورة المورد
supplierName|Fournisseur|Supplier|Proveedor|المورد
supplyType|Nature de la prestation|Supply type|Tipo de suministro|نوع التوريد
surface|Surface de recherche|Search surface|Superficie de búsqueda|واجهة البحث
targetId|Cible (id)|Target (id)|Objetivo (id)|الهدف (معرّف)
targetType|Type de cible|Target type|Tipo de objetivo|نوع الهدف
tax|TVA|VAT|IVA|الضريبة
taxBase|TVA en devise de base|VAT (base currency)|IVA (moneda base)|الضريبة (العملة الأساسية)
taxCategory|Catégorie de TVA|VAT category|Categoría de IVA|فئة الضريبة
taxCountry|Pays de TVA|VAT country|País del IVA|بلد الضريبة
taxMention|Mention fiscale|Tax mention|Mención fiscal|البيان الضريبي
taxTreatment|Régime de TVA|VAT treatment|Régimen de IVA|المعاملة الضريبية
template|Modèle|Template|Plantilla|القالب
timezone|Fuseau horaire|Time zone|Zona horaria|المنطقة الزمنية
title|Titre|Title|Título|العنوان
toDate|Au|To|Hasta|إلى
toEmail|Destinataire|Recipient|Destinatario|المستلم
topicId|Sujet (id)|Topic (id)|Tema (id)|الموضوع (معرّف)
topics|Sujets|Topics|Temas|المواضيع
total|Total|Total|Total|الإجمالي
trackingNumber|N° de suivi|Tracking number|N.º de seguimiento|رقم التتبع
translations|Traductions|Translations|Traducciones|الترجمات
trialDays|Jours d'essai|Trial days|Días de prueba|أيام التجربة
triggerCount|Déclencheurs|Trigger count|Desencadenantes|عدد المحفزات
trustedCatalogue|Catalogue de confiance|Trusted catalogue|Catálogo de confianza|كتالوج موثوق
twoFactorEnabled|Double authentification|Two-factor enabled|Doble autenticación|المصادقة الثنائية
type|Type|Type|Tipo|النوع
unitPrice|Prix unitaire|Unit price|Precio unitario|سعر الوحدة
updatedAt|Modifié le|Updated at|Modificado el|تاريخ التعديل
updatedBy|Modifié par|Updated by|Modificado por|عدّله
upvotesReceived|Votes positifs reçus|Upvotes received|Votos positivos recibidos|الأصوات الإيجابية المستلمة
url|URL|URL|URL|الرابط
userAgent|Navigateur|User agent|Navegador|المتصفح
userId|Utilisateur (id)|User (id)|Usuario (id)|المستخدم (معرّف)
userName|Utilisateur|User|Usuario|المستخدم
validFrom|Valide du|Valid from|Válido desde|صالح من
validTo|Valide jusqu'au|Valid to|Válido hasta|صالح حتى
validUntil|Valable jusqu'au|Valid until|Válido hasta|صالح حتى
valueDate|Date de valeur|Value date|Fecha valor|تاريخ القيمة
variantId|Variante (id)|Variant (id)|Variante (id)|المتغير (معرّف)
vatNumber|N° de TVA|VAT number|NIF-IVA|الرقم الضريبي
viewCount|Vues|Views|Vistas|المشاهدات
warehouseId|Entrepôt (id)|Warehouse (id)|Almacén (id)|المستودع (معرّف)
website|Site web|Website|Sitio web|الموقع الإلكتروني
weightGrams|Poids (g)|Weight (g)|Peso (g)|الوزن (غ)
width|Largeur|Width|Anchura|العرض
`);

/** Mots pour les clés composées des modules futurs (repli quand la clé exacte manque). */
export const WORDS = parse(`
id|identifiant|ID|identificador|المعرّف
name|nom|name|nombre|الاسم
title|titre|title|título|العنوان
date|date|date|fecha|التاريخ
at|date|at|fecha|تاريخ
status|statut|status|estado|الحالة
amount|montant|amount|importe|المبلغ
total|total|total|total|الإجمالي
code|code|code|código|الرمز
number|numéro|number|número|الرقم
count|nombre|count|número|العدد
type|type|type|tipo|النوع
kind|type|kind|tipo|النوع
label|libellé|label|etiqueta|التسمية
email|e-mail|email|correo|البريد
phone|téléphone|phone|teléfono|الهاتف
created|création|created|creación|الإنشاء
updated|modification|updated|modificación|التعديل
start|début|start|inicio|البداية
end|fin|end|fin|النهاية
customer|client|customer|cliente|العميل
user|utilisateur|user|usuario|المستخدم
note|note|note|nota|ملاحظة
price|prix|price|precio|السعر
currency|devise|currency|moneda|العملة
description|description|description|descripción|الوصف
`);

/** Libellés des valeurs d'énumération fréquentes. */
export const ENUM_LABELS = parse(`
DRAFT|Brouillon|Draft|Borrador|مسودة
PUBLISHED|Publié|Published|Publicado|منشور
ARCHIVED|Archivé|Archived|Archivado|مؤرشف
DELETED|Supprimé|Deleted|Eliminado|محذوف
PENDING|En attente|Pending|Pendiente|قيد الانتظار
APPROVED|Approuvé|Approved|Aprobado|موافق عليه
REJECTED|Refusé|Rejected|Rechazado|مرفوض
CANCELLED|Annulé|Cancelled|Cancelado|ملغى
SPAM|Indésirable|Spam|Spam|رسائل مزعجة
TRASH|Corbeille|Trash|Papelera|سلة المهملات
SENT|Envoyé|Sent|Enviado|مرسل
ACCEPTED|Accepté|Accepted|Aceptado|مقبول
EXPIRED|Expiré|Expired|Caducado|منتهي
CONVERTED|Converti|Converted|Convertido|محوّل
ISSUED|Émis|Issued|Emitido|صادر
PARTIALLY_PAID|Partiellement payé|Partially paid|Pagado parcialmente|مدفوع جزئياً
PAID|Payé|Paid|Pagado|مدفوع
CREDITED|Crédité|Credited|Abonado|دائن
REQUESTED|Demandé|Requested|Solicitado|مطلوب
CONFIRMED|Confirmé|Confirmed|Confirmado|مؤكد
COMPLETED|Terminé|Completed|Completado|مكتمل
SHIPPED|Expédié|Shipped|Enviado|مشحون
DELIVERED|Livré|Delivered|Entregado|مسلّم
REFUNDED|Remboursé|Refunded|Reembolsado|مسترد
RETURNED|Retourné|Returned|Devuelto|مرتجع
READY|Prêt|Ready|Listo|جاهز
RECEIVED|Reçu|Received|Recibido|مستلم
CLOSED|Clôturé|Closed|Cerrado|مغلق
OPEN|Ouvert|Open|Abierto|مفتوح
NEW|Nouveau|New|Nuevo|جديد
QUALIFIED|Qualifié|Qualified|Calificado|مؤهل
PROPOSAL|Proposition|Proposal|Propuesta|عرض
NEGOTIATION|Négociation|Negotiation|Negociación|تفاوض
WON|Gagné|Won|Ganado|مكسوب
LOST|Perdu|Lost|Perdido|خاسر
PENDING_PAYMENT|Paiement en attente|Payment pending|Pago pendiente|بانتظار الدفع
PENDING_APPROVAL|En attente d'approbation|Pending approval|Pendiente de aprobación|بانتظار الموافقة
PARTIALLY_RECEIVED|Partiellement reçu|Partially received|Recibido parcialmente|مستلم جزئياً
CHECKED_IN|Arrivé|Checked in|Registrado|تم تسجيل الوصول
NO_SHOW|Absent|No-show|No presentado|لم يحضر
BEGINNER|Débutant|Beginner|Principiante|مبتدئ
INTERMEDIATE|Intermédiaire|Intermediate|Intermedio|متوسط
ADVANCED|Avancé|Advanced|Avanzado|متقدم
quote|Devis|Quote|Presupuesto|عرض سعر
invoice|Facture|Invoice|Factura|فاتورة
credit_note|Avoir|Credit note|Factura rectificativa|إشعار دائن
active|Actif|Active|Activo|نشط
archived|Archivé|Archived|Archivado|مؤرشف
visible|Visible|Visible|Visible|ظاهر
hidden|Masqué|Hidden|Oculto|مخفي
offer|Offre|Offer|Oferta|عرض
wanted|Recherche|Wanted|Búsqueda|مطلوب
bank_transfer|Virement|Bank transfer|Transferencia|تحويل مصرفي
card|Carte|Card|Tarjeta|بطاقة
cash|Espèces|Cash|Efectivo|نقداً
check|Chèque|Check|Cheque|شيك
direct_debit|Prélèvement|Direct debit|Domiciliación|خصم مباشر
other|Autre|Other|Otro|أخرى
unmatched|Non rapproché|Unmatched|Sin conciliar|غير مطابق
suggested|Suggéré|Suggested|Sugerido|مقترح
partial|Partiel|Partial|Parcial|جزئي
reconciled|Rapproché|Reconciled|Conciliado|مطابق
ignored|Ignoré|Ignored|Ignorado|متجاهل
pending|En attente|Pending|Pendiente|قيد الانتظار
sent|Envoyé|Sent|Enviado|مرسل
failed|Échoué|Failed|Fallido|فاشل
cancelled|Annulé|Cancelled|Cancelado|ملغى
succeeded|Réussi|Succeeded|Completado|ناجح
paid|Payé|Paid|Pagado|مدفوع
open|Ouvert|Open|Abierto|مفتوح
resolved|Résolu|Resolved|Resuelto|محلول
dismissed|Classé sans suite|Dismissed|Desestimado|مرفوض
standard|Normal|Standard|General|عادي
reduced|Réduit|Reduced|Reducido|مخفض
zero|Zéro|Zero|Cero|صفر
exempt|Exonéré|Exempt|Exento|معفى
goods|Biens|Goods|Bienes|سلع
services|Services|Services|Servicios|خدمات
asset|Actif|Asset|Activo|أصول
liability|Passif|Liability|Pasivo|خصوم
equity|Capitaux propres|Equity|Patrimonio neto|حقوق الملكية
income|Produit|Income|Ingreso|إيرادات
expense|Charge|Expense|Gasto|مصروفات
`);
