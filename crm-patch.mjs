import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const dir = resolve(process.argv[2] || 'output');
const file = resolve(dir, 'index.html');
let html = readFileSync(file, 'utf8');
const endpoint = 'https://vahcyzpcrufnwydsjycu.supabase.co/functions/v1/site-lead';
const match = html.match(/<form\b[^>]*class="brief"[^>]*>[\s\S]*?<\/form>/);
if (!match) throw new Error('CRM: existing contact form not found');
let form = match[0];
const fields = { NOME:'nome', COMPANY:'empresa', EMAIL:'email', TELEFONE:'telefone', COMO_PODEMOS_TE_AJUDAR:'interesse', website_field:'website' };
for (const [before, after] of Object.entries(fields)) {
  const attr = 'name="' + before + '"';
  if (!form.includes(attr)) throw new Error('CRM: missing expected field ' + before);
  form = form.replace(attr, 'name="' + after + '"');
}
form = form.replace(/<form\b[^>]*>/, '<form class="brief" action="' + endpoint + '" method="POST">');
const options = [
  ['Humtech — Recrutamento em TI','Recrutamento e Seleção'],
  ['Humtalent — Lideranças','Recrutamento e Seleção'],
  ['Humconsult — RH estratégico','RH Estratégico'],
  ['HumSys — Sistema de gestão de RH','Outro'],
  ['Ainda não sei, quero orientação','Outro'],
];
for (const [label, value] of options) {
  const option = new RegExp('<option(?:\\s+[^>]*)?>' + label + '</option>');
  if (!option.test(form)) throw new Error('CRM: missing option ' + label);
  form = form.replace(option, '<option value="' + value + '">' + label + '</option>');
}
const hidden = '<input type="hidden" name="cargo" value="" />\n' +
  '<input type="hidden" name="mensagem" value="" />\n' +
  '<input type="hidden" name="redirect" value="https://humgroup.vercel.app/obrigado" />\n';
form = form.replace('</form>', hidden + '</form>');
html = html.replace(match[0], () => form);
const client = `
'use strict';
document.addEventListener('submit', function (event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.matches('form.brief')) return;
  // Replace the old preview-only handler without affecting the rest of the site.
  event.stopImmediatePropagation();
  if (form.elements.namedItem('website').value.trim()) {
    event.preventDefault();
    return;
  }
  if (!form.checkValidity()) {
    event.preventDefault();
    form.reportValidity();
    return;
  }
  const interest = form.elements.namedItem('interesse');
  const label = interest.selectedOptions[0]?.textContent?.trim() || '';
  form.elements.namedItem('mensagem').value = 'Solução de interesse: ' + label;
  form.elements.namedItem('redirect').value = window.location.origin + '/obrigado';
  const status = form.querySelector('.form-status');
  if (status) status.textContent = 'Enviando seus dados…';
}, true);
`;
if (!html.includes('</head>')) throw new Error('CRM: HTML head not found');
html = html.replace('</head>', '<script src="/crm-lead.js" defer></script>\n</head>');
writeFileSync(file, html);
writeFileSync(resolve(dir, 'crm-lead.js'), client);
const css = html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"/)?.[1];
const stylesheet = css ? '<link rel="stylesheet" href="/' + css.replace(/^\.\//,'').replace(/^\//,'') + '">' : '';
const thankyou = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Obrigado — Humgroup</title>' + stylesheet + '<style>body{margin:0;background:#f6f1ea;color:#33058d;font-family:"DM Sans",Arial,sans-serif}main{min-height:100vh;display:grid;place-items:center;padding:32px;box-sizing:border-box}article{max-width:620px}h1{font-size:clamp(2.5rem,7vw,4.5rem);line-height:1.05;margin:24px 0}p{font-size:1.15rem;line-height:1.6}a{display:inline-block;margin-top:24px;color:#33058d;font-weight:700}</style></head><body><main><article><strong>Humgroup</strong><h1>Obrigado pelo contato!</h1><p>Recebemos seus dados. Em breve, nosso time comercial entrará em contato.</p><a href="/">Voltar ao site</a></article></main></body></html>';
mkdirSync(resolve(dir,'obrigado'),{recursive:true});
writeFileSync(resolve(dir,'obrigado','index.html'),thankyou);
console.log('CRM: form action, POST fields, interest mapping and thank-you page configured.');
