const fs = require('fs');

const records = JSON.parse(fs.readFileSync('public/data/sources.json', 'utf8'));
const validStatuses = new Set(['candidate', 'source-checked', 'owner-verified', 'rejected']);
const requiredFields = ['businessName', 'website', 'location', 'sourceType'];

if (records.length !== 10) throw new Error(`Expected 10 records, found ${records.length}.`);
for (const record of records) {
  if (!validStatuses.has(record.status)) throw new Error(`${record.id}: invalid status.`);
  if (record.status !== 'source-checked') throw new Error(`${record.id}: expected source-checked status.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.checkedAt)) throw new Error(`${record.id}: invalid checkedAt date.`);
  if (!record.auditNote?.value || !record.auditNote.evidenceUrl || record.auditNote.checkedAt !== record.checkedAt) throw new Error(`${record.id}: audit note lacks complete evidence.`);
  for (const key of requiredFields) {
    const field = record[key];
    if (!field?.value || !field.evidenceUrl || field.checkedAt !== record.checkedAt) throw new Error(`${record.id}: ${key} lacks complete evidence.`);
  }
  if (!record.inventoryFocus?.length || record.inventoryFocus.some(item => !item.value || !item.evidenceUrl || item.checkedAt !== record.checkedAt)) throw new Error(`${record.id}: inventory focus lacks complete evidence.`);
  if (!record.evidence?.length || record.evidence.some(item => !item.url || item.checkedAt !== record.checkedAt)) throw new Error(`${record.id}: record evidence is incomplete.`);
}
console.log(`Validated ${records.length} source-checked DFW records.`);
