// Silah tutmaq: animasiyadan sonra qollar iki sümüklü IK ilə silaha aparılır, silah sağ ovucda durur.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), S = new V(), D = new V(), P = new V(), E = new V(), T = new V(), F = new V(), X = new V(), Y = new V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), pq = new Q(), a = new Q(), f = new Q(), h = new Q(), w = new Q(), v = new V(), AX = new V(1, 0, 0), grip = new V();
const basis = (out, fwd, up) => { X.crossVectors(up, fwd).normalize(); Y.crossVectors(fwd, X); return out.makeBasis(X, Y, fwd); };
function rig(man) { // bədən dəyişəndə bir dəfə
  if (man.rig?.bones === man.bones) return man.rig; const B = man.body.bones, id = Object.fromEntries(B.map((b, i) => [b[0], i])), at = (n) => new V(...B[id[n]][2]), r = { bones: man.bones, id, s: {} }, chain = (n) => { const o = []; for (let i = id[n]; i >= 0; i = B[i][1]) o.unshift(i); return o; };
  for (const [s, e] of [['Left', 1], ['Right', -1]]) { const A = at(s + 'Arm'), Fo = at(s + 'ForeArm'), H = at(s + 'Hand'), k = at(s + 'HandIndex1').sub(at(s + 'HandPinky1')).normalize(), d = at(s + 'HandMiddle1').sub(H).normalize(), k2 = k.clone().addScaledVector(d, -k.dot(d)).normalize();
    r.s[s] = { e, up: chain(s + 'Shoulder'), arm: id[s + 'Arm'], fore: id[s + 'ForeArm'], hand: id[s + 'Hand'], off: at(s + 'Arm').sub(at(s + 'Shoulder')), l1: A.distanceTo(Fo), l2: Fo.distanceTo(H), d1: Fo.clone().sub(A).normalize(), d2: H.clone().sub(Fo).normalize(), rest: basis(new THREE.Matrix4(), d, k2).clone().transpose(), curl: new Q().setFromAxisAngle(k, -e * 0.95), fingers: B.map((b, i) => i).filter((i) => new RegExp(`^${s}Hand(Index|Middle|Ring|Pinky)[123]$`).test(B[i][0])), palm: at(s + 'HandMiddle1').distanceTo(H) * 0.8 }; }
  return (man.rig = r);
}
function shoulder(man, r) { S.set(0, 0, 0); pq.identity(); for (const i of r.up) { const b = man.bones[i]; S.add(v.copy(b.position).applyQuaternion(pq)); pq.multiply(b.quaternion); } S.add(v.copy(r.off).applyQuaternion(pq)); }
function reach(man, r, to, dir) { // to: biləyin yeri, dir: ovucun baxdığı tərəf (root fəzasında)
  shoulder(man, r); D.copy(to).sub(S); const d = Math.min(D.length(), (r.l1 + r.l2) * 0.985); D.normalize(); const x = (r.l1 ** 2 - r.l2 ** 2 + d * d) / (2 * d); P.set(r.e * 0.55, -1, -0.15); P.addScaledVector(D, -P.dot(D)).normalize(); E.copy(S).addScaledVector(D, x).addScaledVector(P, Math.sqrt(Math.max(0, r.l1 ** 2 - x * x))); T.copy(S).addScaledVector(D, d);
  a.setFromUnitVectors(r.d1, v.copy(E).sub(S).normalize()); f.setFromUnitVectors(r.d2, v.copy(T).sub(E).normalize()); h.setFromRotationMatrix(m2.multiplyMatrices(basis(m1, dir, UP), r.rest));
  man.bones[r.arm].quaternion.copy(pq.invert()).multiply(a); man.bones[r.fore].quaternion.copy(a.invert()).multiply(w.copy(f)); man.bones[r.hand].quaternion.copy(f.invert()).multiply(h); for (const i of r.fingers) man.bones[i].quaternion.copy(r.curl);
}
// aim 0..1: aşağı salınmış → nişan; pitch: yuxarı müsbət
export function hold(man, gun, spec, aim, pitch, kick = 0) {
  const r = rig(man), R = r.s.Right, L = r.s.Left, down = 1 - aim, ang = pitch * aim - down * (spec.two ? 0.75 : 1.15) + kick * 4; shoulder(man, R); const sh = S.clone();
  F.set(down * (spec.two ? 0.45 : 0), Math.sin(ang), Math.cos(ang)).normalize(); const fwd = F.clone();
  if (spec.two) grip.set(sh.x + 0.05, sh.y - 0.1 - down * 0.2, sh.z + 0.26 - down * 0.02); else grip.set(sh.x + 0.13 * aim - 0.05 * down, sh.y - 0.04 - down * 0.38, sh.z + 0.5 * aim + 0.16 * down); if (aim) grip.addScaledVector(fwd, pitch * 0.05 - kick * 2); grip.y += Math.sin(pitch) * 0.42 * aim;
  const g = grip.clone(); reach(man, R, v.copy(g).addScaledVector(fwd, -R.palm).clone(), fwd); g.copy(T).addScaledVector(fwd, R.palm);
  if (spec.two || aim > 0.5) { const l = g.clone().addScaledVector(fwd, spec.fore ?? 0.015); l.y -= spec.two ? 0.035 : 0.02; l.x += spec.two ? 0.02 : 0.035; const dir = new V(-0.55, 0.25, 0.8).normalize(); reach(man, L, l.addScaledVector(dir, -L.palm), dir); }
  gun.position.copy(g); gun.quaternion.setFromRotationMatrix(basis(m1, fwd, UP)); gun.visible = true;
}
// Yalnız bir əli verilən yerə aparır (root fəzasında): fənər, qapı, ocaq
export function reachHand(man, side, to, dir) { const r = rig(man); reach(man, r.s[side], to, dir); }
