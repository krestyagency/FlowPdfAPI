import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateOrReservedIp,
  validateExternalUrlSyntax,
} from '../src/server/utils/ssrfGuard.ts';
import {
  interpolateTemplate,
  sanitizeHtml,
  validateAndPrepareDocument,
} from '../src/server/utils/templateEngine.ts';

describe('Moteur de modèles et sécurité SSRF / XSS', () => {
  it('interpole les variables JSON et échappe le HTML dangereux', () => {
    const tpl = '<h1>{{title}}</h1><ul>{{#each items}}<li>{{this.name}}</li>{{/each}}</ul>';
    const result = interpolateTemplate(tpl, {
      title: '<script>alert(1)</script>Facture',
      items: [{ name: 'Article A' }, { name: 'Article B' }],
    });

    assert.ok(!result.includes('<script>'));
    assert.ok(result.includes('&lt;script&gt;alert(1)&lt;/script&gt;Facture'));
    assert.ok(result.includes('<li>Article A</li><li>Article B</li>'));
  });

  it('bloque l’accès aux propriétés prototype dans le moteur de modèle', () => {
    const tpl = '<span>{{__proto__.polluted}}{{constructor.name}}</span>';
    const result = interpolateTemplate(tpl, {});
    assert.equal(result, '<span></span>');
  });

  it('supprime les balises script, iframe et gestionnaires d’événements inline', () => {
    const dirty =
      '<div onclick="alert(1)"><script>fetch("http://evil")</script><iframe src="https://x.test"></iframe><p>Texte propre</p></div>';
    const clean = sanitizeHtml(dirty);
    assert.ok(!clean.includes('<script'));
    assert.ok(!clean.includes('<iframe'));
    assert.ok(!clean.includes('onclick'));
    assert.ok(clean.includes('<p>Texte propre</p>'));
  });

  it('bloque les adresses IP privées, loopback et métadonnées cloud (SSRF)', () => {
    assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
    assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
    assert.equal(isPrivateOrReservedIp('172.16.4.12'), true);
    assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
    assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
    assert.equal(isPrivateOrReservedIp('::1'), true);
    assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);

    assert.equal(validateExternalUrlSyntax('http://127.0.0.1:8080/secret').allowed, false);
    assert.equal(validateExternalUrlSyntax('http://localhost/admin').allowed, false);
    assert.equal(validateExternalUrlSyntax('http://169.254.169.254/latest/meta-data/').allowed, false);
    assert.equal(validateExternalUrlSyntax('file:///etc/passwd').allowed, false);
    assert.equal(validateExternalUrlSyntax('https://cdn.example.com/logo.png').allowed, true);
  });

  it('rejette un HTML contenant une image pointant vers une IP interne', () => {
    assert.throws(() => {
      validateAndPrepareDocument({
        html: '<img src="http://192.168.1.1/admin.png" />',
        data: {},
      });
    }, /bloquée/);
  });

  it('préserve les accolades littérales et un document HTML complet lorsque skipInterpolation est actif', () => {
    const rawDoc =
      '<html><head><title>Test</title></head><body><h1>{{client}} - {{titre}}</h1><script>evil()</script></body></html>';
    const prepared = validateAndPrepareDocument({
      html: rawDoc,
      css: 'body { font-family: Arial; }',
      skipInterpolation: true,
    });

    assert.ok(prepared.bodyHtml.includes('{{client}} - {{titre}}'));
    assert.ok(!prepared.bodyHtml.includes('<script'));
    assert.ok(prepared.fullDocumentHtml.includes('<style>body { font-family: Arial; }</style></head>'));
    assert.equal(prepared.fullDocumentHtml.match(/<html/gi)?.length, 1);

    assert.throws(() => {
      validateAndPrepareDocument({
        html: '<img src="http://127.0.0.1/secret.png" />',
        skipInterpolation: true,
      });
    }, /bloquée/);
  });
});

