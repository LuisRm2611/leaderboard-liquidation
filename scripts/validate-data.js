const fs = require('fs');

const records = JSON.parse(fs.readFileSync('public/data/sources.json', 'utf8'));
const validStatuses = new Set(['candidate', 'source-checked', 'owner-verified', 'rejected']);
const publicStatuses = new Set(['source-checked', 'owner-verified']);
const requiredSourceCheckedFields = ['businessName', 'website', 'location', 'sourceType'];

for (const record of records) {
  if (!record.id) throw new Error('Record is missing an id.');
  if (!validStatuses.has(record.status)) throw new Error(`${record.id}: invalid status.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.checkedAt)) throw new Error(`${record.id}: invalid checkedAt date.`);
  if (!record.auditNote?.value || record.auditNote.checkedAt !== record.checkedAt) throw new Error(`${record.id}: audit note lacks a checkedAt date or explanation.`);

  if (publicStatuses.has(record.status)) {
    for (const key of requiredSourceCheckedFields) {
      const field = record[key];
      if (!field?.value || !field.evidenceUrl || field.checkedAt !== record.checkedAt) throw new Error(`${record.id}: ${key} lacks complete live evidence.`);
    }
    if (!record.inventoryFocus?.length || record.inventoryFocus.some(item => !item.value || !item.evidenceUrl || item.checkedAt !== record.checkedAt)) throw new Error(`${record.id}: inventory focus lacks complete evidence.`);
    if (!record.evidence?.length || record.evidence.some(item => !item.url || item.checkedAt !== record.checkedAt)) throw new Error(`${record.id}: record evidence is incomplete.`);
  }

  if (record.status === 'candidate' || record.status === 'rejected') {
    if (!record.auditNote.value) throw new Error(`${record.id}: ${record.status} record lacks an audit explanation.`);
  }
}

const publicCount = records.filter(record => publicStatuses.has(record.status)).length;
console.log(`Validated ${records.length} records; ${publicCount} are eligible for public display.`);
