// Нецензурни думи в чата: съобщението минава, но авторът му вижда „haha very funny“. Проверява се цяла дума, за да минават безобидни като jewel, dickens или курс.
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
const BAD = [
  /^n+i+g+a+[hsz]*$/, /^n+i+g{2,}(a|e|u|y|l|$)/, /^n+i+g+e+r+s+$/, /^j+e+w+[sz]*$/, /^k+i+k+e+s*$/, /^f+a+g+(s+|g*o+t+s*)?$/, /^c+h+i+n+k+s*$/, /^r+e+t+a+r+d/, /^t+r+a+n+y+$/,
  /^(mother)?f+u+c+k/, /^(bull)?s+h+i+t+(s|ty|ter|head)?$/, /^b+i+t+c+h/, /^c+u+n+t+s*$/, /^d+i+c+k+(s|head)*$/, /^a+s+s+h+o+l+e+s*$/, /^w+h+o+r+e+s*$/, /^s+l+u+t+s*$/,
  /^(kurv[aio]|putk[aio]|pederas|chifut|negar$|ebasi|shiban)/,
  /^н+е+г+(ър|ъра|ри|рите|ър[ч].*)$/, /^н+и+г+а+$/, /^ч+и+ф+у+т/, /^ж+и+д+(ове|а)?$/, /^к+у+р+в/, /^п+у+т+к/, /^п+е+д+(е+р+а+с|а+л+(и|ът|а)?$)/, /^х+у+[йяе]/, /^(на|за|раз|пре|из|от)?е+б+[аеил]/, /^к+у+р+(а+|ове|ец)?$/, /^л+а+й+н/, /^г+ъ+з/, /^ш+и+б+а+н/,
];
export function rude(s) {
  const t = String(s).normalize('NFC').toLowerCase().replace(/[013457@$]|!(?=[a-z])/g, c => LEET[c]).replace(/(^|[^a-zа-я])([a-zа-я](?:[\s._*-]+[a-zа-я](?![a-zа-я])){2,})/g, (_, a, b) => a + b.replace(/[^a-zа-я]/g, ''));
  return t.split(/[^a-zа-я]+/).some(w => w && BAD.some(r => r.test(w)));
}
