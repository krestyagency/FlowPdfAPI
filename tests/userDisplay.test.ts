import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractFirstNames } from '../src/client/lib/userDisplay.ts';

describe('Extraction des prénoms pour la salutation du tableau de bord', () => {
  it('extrait le prénom depuis un format standard Prénom Nom', () => {
    assert.equal(extractFirstNames('Camille Laurent'), 'Camille');
    assert.equal(extractFirstNames('Jean-Paul Sartre'), 'Jean-Paul');
  });

  it('conserve tous les prénoms dans un format Prénom1 Prénom2 Nom', () => {
    assert.equal(extractFirstNames('Jean Marc Koffi'), 'Jean Marc');
    assert.equal(extractFirstNames('Marie Claire de Gaulle'), 'Marie Claire');
  });

  it('gère les formats NOM Prénom(s) et Prénom(s) NOM en majuscules', () => {
    assert.equal(extractFirstNames('KOUASSI Jean Marc'), 'Jean Marc');
    assert.equal(extractFirstNames('Jean Marc KOUASSI'), 'Jean Marc');
  });

  it('gère les noms simples ou absents', () => {
    assert.equal(extractFirstNames('Camille'), 'Camille');
    assert.equal(extractFirstNames(''), 'Bienvenue');
    assert.equal(extractFirstNames(null), 'Bienvenue');
  });
});
