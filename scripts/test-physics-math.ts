import { strict as assert } from 'node:assert';

// Ballistics: range for 45 deg, no drag
{
  const v0 = 50, ang = 45 * Math.PI / 180, g = 9.81;
  const range = (v0 * v0 * Math.sin(2 * ang)) / g;
  const maxH = (v0 * v0 * Math.sin(ang) * Math.sin(ang)) / (2 * g);
  const flight = (2 * v0 * Math.sin(ang)) / g;
  console.log('Ballistics 45deg: range', range.toFixed(2), 'maxH', maxH.toFixed(2), 'flight', flight.toFixed(2));
  assert.ok(range > 250 && range < 260);
  assert.ok(maxH > 63 && maxH < 64);
}

// Pendulum period
{
  const L = 3.0, g = 9.81;
  const T = 2 * Math.PI * Math.sqrt(L / g);
  console.log('Pendulum T', T.toFixed(3));
  assert.ok(T > 3.4 && T < 3.5);
}

// Spring frequency
{
  const k = 20, m = 2;
  const f = Math.sqrt(k / m) / (2 * Math.PI);
  console.log('Spring f', f.toFixed(3));
  assert.ok(f > 0.5 && f < 0.51);
}

// Orbital period
{
  const r = 30, v = 34;
  const T = (2 * Math.PI * r) / v;
  console.log('Orbital T', T.toFixed(3));
  assert.ok(T > 5.5 && T < 5.6);
}

// Inclined plane acceleration
{
  const ang = 30 * Math.PI / 180, mu = 0.15;
  const a = 9.81 * (Math.sin(ang) - mu * Math.cos(ang));
  console.log('Incline a', a.toFixed(3));
  assert.ok(a > 3.5 && a < 3.8);
}

// Collision elastic (e=1): swap velocities for equal mass
{
  const m1 = 2, m2 = 2, v1 = 8, v2 = -4, e = 1;
  const v1f = ((m1 - e * m2) * v1 + (1 + e) * m2 * v2) / (m1 + m2);
  const v2f = ((m2 - e * m1) * v2 + (1 + e) * m1 * v1) / (m1 + m2);
  console.log('Collision v1f', v1f.toFixed(3), 'v2f', v2f.toFixed(3));
  assert.ok(Math.abs(v1f - (-4)) < 1e-9);
  assert.ok(Math.abs(v2f - 8) < 1e-9);
}

// Lever torque
{
  const loadMass = 50, loadDist = 1.2, effortForce = 250, effortDist = 2.5;
  const tLoad = loadMass * 9.81 * loadDist;
  const tEff = effortForce * effortDist;
  console.log('Lever tLoad', tLoad.toFixed(1), 'tEff', tEff.toFixed(1));
  assert.ok(tEff > tLoad);
}

// Gyroscope precession
{
  const mass = 1.5, g = 9.81, R = 2.6, theta = 0.42, omega = 180 * Math.PI / 180;
  const prec = (mass * g * R * Math.sin(theta)) / (mass * R * R * omega);
  console.log('Gyro precession', prec.toFixed(4));
  assert.ok(prec > 0);
}

// Wave speed
{
  const T = 60, mu = 0.01;
  const v = Math.sqrt(T / mu);
  console.log('Wave speed', v.toFixed(2));
  assert.ok(Math.abs(v - 77.46) < 0.01);
}

// Electron shells fill order (H to Ne)
{
  const shells = (n: number) => {
    const out: number[] = [];
    let rem = n;
    const caps = [2, 8, 8, 18, 18, 32];
    for (let i = 0; i < caps.length && rem > 0; i++) {
      const take = Math.min(caps[i], rem);
      out.push(take);
      rem -= take;
    }
    return out;
  };
  console.log('H shells', shells(1));
  console.log('C shells', shells(6));
  console.log('Ne shells', shells(10));
  assert.deepEqual(shells(1), [1]);
  assert.deepEqual(shells(6), [2, 4]);
  assert.deepEqual(shells(10), [2, 8]);
}

console.log('ALL MATH TESTS PASSED');