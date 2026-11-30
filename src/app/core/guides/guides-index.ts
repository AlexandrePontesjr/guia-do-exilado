import { CRAFT_BASICO } from './craft-basico';
import { DEFESAS_RESISTENCIAS } from './defesas-resistencias';
import { EQUIPAMENTOS_CAMPANHA } from './equipamentos-campanha';
import type { Guide } from './guide-types';
import { REGEX_GUIA } from './regex-guia';

/** Todos os guias da biblioteca. Para criar outro: escreva um `Guide` e inclua aqui. */
export const GUIDES: Guide[] = [DEFESAS_RESISTENCIAS, EQUIPAMENTOS_CAMPANHA, REGEX_GUIA, CRAFT_BASICO];
