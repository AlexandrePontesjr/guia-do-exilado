import { CRAFT_BASICO } from './craft-basico';
import { CRAFT_BASICO_EN } from './craft-basico.en';
import { DEFESAS_RESISTENCIAS } from './defesas-resistencias';
import { DEFESAS_RESISTENCIAS_EN } from './defesas-resistencias.en';
import { EQUIPAMENTOS_CAMPANHA } from './equipamentos-campanha';
import { EQUIPAMENTOS_CAMPANHA_EN } from './equipamentos-campanha.en';
import type { Guide } from './guide-types';
import { REGEX_GUIA } from './regex-guia';
import { REGEX_GUIA_EN } from './regex-guia.en';

/**
 * Todos os guias da biblioteca, em português (texto-base). Para criar outro: escreva um `Guide` em português,
 * escreva a versão em inglês (mesmo `id` e mesma estrutura, arquivo `.en.ts`) e inclua os dois aqui.
 */
export const GUIDES: Guide[] = [DEFESAS_RESISTENCIAS, EQUIPAMENTOS_CAMPANHA, REGEX_GUIA, CRAFT_BASICO];

/** Os mesmos guias em inglês (mesma ordem e mesmos ids). */
export const GUIDES_EN: Guide[] = [DEFESAS_RESISTENCIAS_EN, EQUIPAMENTOS_CAMPANHA_EN, REGEX_GUIA_EN, CRAFT_BASICO_EN];

/** Lista de guias no idioma da interface. */
export const guidesFor = (lang: string): Guide[] => (lang === 'en' ? GUIDES_EN : GUIDES);
