// Le voyage exige WebGL 2 : three (≥ r163) refuse WebGL 1.
export function webgl2Dispo(creerToile = () => document.createElement('canvas')) {
  try { return !!creerToile().getContext('webgl2') } catch { return false }
}
