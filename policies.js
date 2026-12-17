import { policies } from './legal-documents.js';
document.querySelector('#policyVersion').textContent = `버전 ${policies.version} · 작성·적용 기준일 ${policies.effectiveDate}`;
for (const doc of policies.documents) {
  const article = document.createElement('article'); article.id = doc.id;
  const title = document.createElement('h2'); title.textContent = doc.title; article.append(title);
  for (const [heading, copy] of doc.sections) {
    const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = heading; p.textContent = copy; article.append(h, p);
  }
  document.querySelector('#policyDocuments').append(article);
}
const contact = document.createElement('a'); contact.href = `mailto:${policies.contact}`; contact.textContent = policies.contact;
document.querySelector('#policyContact').append(policies.operator + ' · ', contact);
const target = document.getElementById(location.hash.slice(1)); if (target) target.scrollIntoView();
