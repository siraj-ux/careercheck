/**
 * Utilities for Setter phone actions: WhatsApp chat link and vCard (.vcf) contact export.
 */

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Builds a `https://wa.me/...` link from an Indian/international phone number.
 */
export function buildWhatsAppUrl(rawPhone: string): string {
  const digitsOnly = rawPhone.replace(/\D/g, '');
  const normalizedDigits = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;
  return `https://wa.me/${normalizedDigits}`;
}

/**
 * Builds a vCard 3.0 (.vcf) contact file containing the student's name and class/academic level.
 */
export function buildStudentVCard(params: {
  studentName: string;
  phone: string;
  classLabel?: string | null;
}): {
  filename: string;
  displayName: string;
  content: string;
} {
  const cleanName = params.studentName.trim() || 'Student';
  const cleanClass = params.classLabel?.trim() || '';
  const displayName = cleanClass ? `${cleanName} - ${cleanClass}` : cleanName;
  const escapedDisplay = escapeVCardText(displayName);
  const escapedClass = escapeVCardText(cleanClass);
  const cleanPhone = params.phone.trim();

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapedDisplay}`,
    `N:;${escapedDisplay};;;`,
    'ORG:CareerChecks',
    ...(cleanClass ? [`TITLE:${escapedClass}`] : []),
    `TEL;TYPE=CELL:${cleanPhone}`,
    `NOTE:${escapeVCardText(
      cleanClass ? `Student: ${cleanName} | Class: ${cleanClass}` : `Student: ${cleanName}`
    )}`,
    'END:VCARD',
  ];

  const slug = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    filename: `${slug || 'student-contact'}.vcf`,
    displayName,
    content: lines.join('\r\n'),
  };
}
