import { CRAFT_ORB_META } from '../craftOrbs';
import { CUBE_TYPE_META } from '../defenseCatalog';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import {
  getPlayerWingEndpoints,
  hasActiveBountyMutator,
  PLAYER_HITBOX_RADIUS,
  PLAYER_WING_RADIUS,
  type EngineWorldState,
} from '../engineState';
import { MAW_CATALYST_SPECS } from '../mawUpgrades';
import type { SpriteAtlas, UnitSpriteKey } from '../sprites';
import { RARITY_META } from '../types';
import { drawMuzzleFlash, drawSpinningPropBlur } from '../unitAnimations';

export function renderLootDrops(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const projCoreColors: Record<string, string> = {
    rivet: '#F5B041',
    flak: '#F97316',
    flare: '#FB923C',
    arc: '#38BDF8',
    sawtooth: '#E2E8F0',
    napalm: '#EF4444',
    glaive: '#FDE047',
    mine: '#F59E0B',
    vortex: '#0EA5E9',
    mortar: '#EA580C',
    soul_lance: '#FB7185',
    beam: '#FEF08A',
    orbital: '#FBBF24',
    siren: '#F43F5E',
    chaff: '#34D399',
    hoarfrost: '#67E8F9',
    cryo_spire: '#38BDF8',
    glacial_pincer: '#A5F3FC',
    vitriol: '#A3E635',
    caustic_bellows: '#84CC16',
    blight_wasp: '#BEF264',
    ball_lightning: '#38BDF8',
  };

  for (const drop of world.lootDrops) {
    if (drop.kind === 'shard') {
      const bobY = Math.sin(world.totalTime * 4.6 + drop.id * 1.4) * 3.4;
      const shimmer = 0.85 + Math.sin(world.totalTime * 7.2 + drop.id) * 0.15;
      ctx.save();
      ctx.translate(drop.x, drop.y + bobY);

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      glow.addColorStop(0, 'rgba(45, 212, 191, 0.55)');
      glow.addColorStop(0.55, 'rgba(13, 148, 136, 0.22)');
      glow.addColorStop(1, 'rgba(13, 148, 136, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      // Faceted abyssal crystal prism (teal hull + gilded core)
      ctx.rotate(Math.sin(world.totalTime * 2.8 + drop.id) * 0.18);
      ctx.fillStyle = '#0F766E';
      ctx.strokeStyle = '#5EEAD4';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, -13 * shimmer);
      ctx.lineTo(8.5, -2);
      ctx.lineTo(5.5, 11 * shimmer);
      ctx.lineTo(-5.5, 11 * shimmer);
      ctx.lineTo(-8.5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.moveTo(0, -10 * shimmer);
      ctx.lineTo(4.5, -1);
      ctx.lineTo(0, 8 * shimmer);
      ctx.lineTo(-4.5, -1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(2.4, 0);
      ctx.lineTo(0, 4);
      ctx.lineTo(-2.4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (drop.kind === 'seal') {
      const bobY = Math.sin(world.totalTime * 4.4 + drop.id * 1.5) * 3.2;
      const shimmer = 0.88 + Math.sin(world.totalTime * 7.6 + drop.id) * 0.12;
      ctx.save();
      ctx.translate(drop.x, drop.y + bobY);

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
      glow.addColorStop(0.52, 'rgba(245, 176, 65, 0.28)');
      glow.addColorStop(1, 'rgba(245, 176, 65, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // 8-point gilded sunburst Solar Seal medallion
      ctx.rotate(world.totalTime * 0.7 + drop.id);
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let k = 0; k < 16; k += 1) {
        const a = (k / 16) * Math.PI * 2;
        const r = (k % 2 === 0 ? 12.5 : 6.4) * shimmer;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (drop.kind === 'signet') {
      const bobY = Math.sin(world.totalTime * 4.0 + drop.id * 1.2) * 3.8;
      const shimmer = 0.92 + Math.sin(world.totalTime * 6.8 + drop.id) * 0.1;
      ctx.save();
      ctx.translate(drop.x, drop.y + bobY);

      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 34);
      glow.addColorStop(0, 'rgba(255, 251, 235, 0.78)');
      glow.addColorStop(0.45, 'rgba(246, 213, 122, 0.36)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();

      // Ornate gilded Solar Signet Key (ring bow + twin star prongs + prismatic core)
      ctx.rotate(Math.sin(world.totalTime * 2.2 + drop.id) * 0.16);
      ctx.strokeStyle = '#FFFBEB';
      ctx.fillStyle = '#D97706';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -6, 7.5 * shimmer, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-2.4, 1, 4.8, 13.5);
      ctx.fillRect(2.4, 7.5, 5.2, 2.6);
      ctx.fillRect(2.4, 11.5, 3.6, 2.4);

      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.arc(0, -6, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (drop.kind === 'catalyst' && drop.catalystId) {
      const spec = MAW_CATALYST_SPECS[drop.catalystId];
      const bobY = Math.sin(world.totalTime * 4.2 + drop.id * 1.4) * 3.4;
      ctx.save();
      ctx.translate(drop.x, drop.y + bobY);

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      glow.addColorStop(0, `${spec.accentHex}99`);
      glow.addColorStop(0.55, `${spec.accentHex}33`);
      glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      // Brass-capped luminous Maw Catalyst ampoule
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = spec.accentHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-7, -11, 14, 22, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = spec.accentHex;
      ctx.beginPath();
      ctx.roundRect(-4.5, -5, 9, 13, 3);
      ctx.fill();

      ctx.fillStyle = '#F6D57A';
      ctx.fillRect(-5, -13.5, 10, 3.5);
      ctx.restore();
      continue;
    }

    const meta = RARITY_META[drop.rarity];
    const orbMeta = drop.kind === 'orb' && drop.craftOrbId ? CRAFT_ORB_META[drop.craftOrbId] : null;
    const accentHex =
      drop.kind === 'warrant'
        ? '#F43F5E'
        : orbMeta
          ? orbMeta.accentHex
          : meta.hex;
    const isWarden = drop.rarity === 'warden';
    const remaining = drop.maxAge - drop.age;
    const urgent = remaining <= 6;
    const pulse = 1 + Math.sin(world.totalTime * (urgent ? 14 : 5) + drop.id) * 0.1;
    const bobY = Math.sin(world.totalTime * 3.8 + drop.id * 1.3) * 3.2;
    const sway = Math.sin(world.totalTime * 2.4 + drop.id) * 0.085;

    ctx.save();
    ctx.translate(drop.x, drop.y + bobY);

    // Warm rarity radial aura glow beneath crate (elevated double-radiance for Sky Warden / Orbs / Warrants)
    const auraR =
      drop.kind === 'warrant' || drop.kind === 'orb' || isWarden
        ? 34
        : drop.kind === 'relic' || drop.kind === 'weapon'
          ? 28
          : 24;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
    aura.addColorStop(0, `${accentHex}55`);
    aura.addColorStop(0.62, `${accentHex}22`);
    aura.addColorStop(1, `${accentHex}00`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Extra gilded crown ring for Sky Warden drops & Bounty Warrants
    if (isWarden || drop.kind === 'warrant') {
      ctx.save();
      ctx.rotate(world.totalTime * (drop.kind === 'warrant' ? 1.4 : 0.9));
      ctx.strokeStyle = drop.kind === 'warrant' ? 'rgba(253, 224, 71, 0.8)' : 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Urgency countdown arc in final 6s so players feel real risk-reward pressure!
    if (urgent) {
      const frac = Math.max(0, remaining / 6);
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `${accentHex}77`;
      ctx.lineWidth = isWarden || drop.kind === 'orb' || drop.kind === 'warrant' ? 1.9 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 20 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    const spriteKey: UnitSpriteKey =
      drop.kind === 'warrant'
        ? 'loot_warrant_scroll'
        : drop.kind === 'orb'
          ? 'loot_craft_orb'
          : drop.kind === 'weapon'
            ? 'loot_weapon'
            : drop.kind === 'relic'
              ? 'loot_relic'
              : drop.kind === 'cube'
                ? 'loot_cube'
                : 'loot_module';
    const lootSprite = atlas.units[spriteKey];

    if (lootSprite?.ready) {
      ctx.save();
      ctx.rotate(sway);
      const baseW =
        drop.kind === 'warrant' || drop.kind === 'orb'
          ? 44
          : drop.kind === 'relic' || drop.kind === 'weapon'
            ? 42
            : 38;
      const drawW = baseW * (0.96 + (pulse - 1) * 0.55);
      const drawH = drawW * (lootSprite.height / lootSprite.width);
      ctx.drawImage(
        lootSprite.canvas,
        -drawW * lootSprite.pivotX,
        -drawH * lootSprite.pivotY,
        drawW,
        drawH
      );
      ctx.restore();

      // Pillar jewel pip on Power Cubes, projectile-hue pip on Attack Modules, orb accent pip on Orbs
      if (drop.kind === 'orb' && orbMeta) {
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(13, 12, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = orbMeta.accentHex;
        ctx.beginPath();
        ctx.arc(13, 12, 4.0, 0, Math.PI * 2);
        ctx.fill();
      } else if (drop.kind === 'cube' && drop.cube) {
        const cubeColor = CUBE_TYPE_META[drop.cube.cubeType].hex;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(12, 11, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cubeColor;
        ctx.beginPath();
        ctx.arc(12, 11, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (drop.kind === 'module' && drop.module?.projectileType) {
        const coreColor = projCoreColors[drop.module.projectileType] ?? meta.hex;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(12, 11, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = coreColor;
        ctx.beginPath();
        ctx.arc(12, 11, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (drop.kind === 'warrant') {
      ctx.fillStyle = '#3F0E16';
      ctx.strokeStyle = '#F5B041';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-13, -8, 26, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (drop.kind === 'orb') {
      ctx.fillStyle = '#1E1136';
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(-2, -2, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (drop.kind === 'weapon') {
      // Procedural fallback while sprite decodes
      ctx.fillStyle = '#1B2230';
      ctx.strokeStyle = meta.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2 - Math.PI / 6;
        const r = 13.5 * pulse;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = meta.hex;
      ctx.fillRect(-6, -2, 12, 4);
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(-2, -5, 4, 10);
    } else if (drop.kind === 'relic') {
      ctx.fillStyle = '#0F2520';
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const r = 14.5 * pulse;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F5B041';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6.5, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6.5, 0);
      ctx.closePath();
      ctx.fill();
    } else if (drop.kind === 'cube' && drop.cube) {
      const cubeColor = CUBE_TYPE_META[drop.cube.cubeType].hex;
      ctx.fillStyle = '#141B29';
      ctx.strokeStyle = meta.hex;
      ctx.lineWidth = 2.1;
      ctx.fillRect(-9.5, -9.5, 19, 19);
      ctx.strokeRect(-9.5, -9.5, 19, 19);

      ctx.fillStyle = cubeColor;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(-2, -2, 4, 4);
    } else {
      const coreColor =
        drop.module?.projectileType
          ? (projCoreColors[drop.module.projectileType] ?? meta.hex)
          : meta.hex;
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#18202E';
      ctx.strokeStyle = meta.hex;
      ctx.lineWidth = 2;
      ctx.fillRect(-8.5, -8.5, 17, 17);
      ctx.strokeRect(-8.5, -8.5, 17, 17);
      ctx.fillStyle = coreColor;
      ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
      if (drop.module?.kind === 'projectile') {
        ctx.fillStyle = '#FFFBEB';
        ctx.fillRect(-1.5, -1.5, 3, 3);
      }
    }

    ctx.restore();
  }
}

export function renderPlayer(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const p = world.player;

  // Blink softly during post-hit invulnerability
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
  } else {
    ctx.save();
  }

  ctx.translate(p.x, p.y);

  // Readability aid: soft ink under-glow + faint warm rim so Barnaby separates from any backdrop
  // (painted towers, biplanes, void art) without adding a hard modern outline.
  const underGlow = ctx.createRadialGradient(0, 0, 8, 0, 0, 46);
  underGlow.addColorStop(0, 'rgba(6, 9, 16, 0.42)');
  underGlow.addColorStop(0.7, 'rgba(6, 9, 16, 0.18)');
  underGlow.addColorStop(1, 'rgba(6, 9, 16, 0)');
  ctx.fillStyle = underGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  const hullFrac = p.maxHp > 0 ? p.hp / p.maxHp : 1;
  const isLowHull = p.hp > 0 && hullFrac <= 0.35;
  if (isLowHull) {
    const isCritical = hullFrac <= 0.2;
    const pulse = 0.55 + 0.45 * Math.sin(world.totalTime * (isCritical ? 11 : 6.5));
    const ringAlpha = isCritical ? 0.55 + pulse * 0.38 : 0.38 + pulse * 0.32;
    ctx.strokeStyle = `rgba(244, 63, 94, ${ringAlpha.toFixed(2)})`;
    ctx.lineWidth = isCritical ? 2.2 : 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle remaining-hull crimson arc cue on outer edge
    ctx.strokeStyle = `rgba(253, 164, 175, ${(ringAlpha * 0.72).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 43.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.05, hullFrac));
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
  }

  const barnabySprite = atlas.units.player_barnaby;
  if (barnabySprite.ready) {
    // Barnaby sprite is illustrated facing UP (12 o'clock) -> align to p.aimAngle
    const recFrac = p.recoilTimer > 0 ? Math.min(1, p.recoilTimer / 0.11) : 0;
    const recPunch = recFrac * recFrac;
    const speed = Math.hypot(p.vx, p.vy);

    // Near-miss wing flutter: a quick dip toward the skimmed wing (cosmetic)
    const skimFlutter =
      p.skimFlutterTimer > 0
        ? p.skimFlutterSide * 0.11 * Math.sin((1 - p.skimFlutterTimer / 0.12) * Math.PI)
        : 0;
    ctx.rotate(p.aimAngle + Math.PI / 2 + p.bank * 0.025 + skimFlutter);
    ctx.translate(0, recPunch * 3.2);
    const bankSquash = 1 - Math.abs(p.bank) * 0.11;
    ctx.scale(bankSquash * (1 + recPunch * 0.05), 1 - recPunch * 0.055);

    const drawW = 70;
    const drawH = drawW * (barnabySprite.height / barnabySprite.width);
    const ox = -drawW * barnabySprite.pivotX;
    const oy = -drawH * barnabySprite.pivotY;

    // Subtle dual wingtip slipstream ribbons when banking/cruising briskly
    if (speed > 135) {
      const slipAlpha = Math.min(0.4, (speed - 135) / 520);
      const slipLen = 14 + Math.min(20, (speed - 135) * 0.08);
      ctx.strokeStyle = `rgba(244, 239, 230, ${slipAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(-drawW * 0.46 - p.bank * 4, oy + drawH * 0.46 + slipLen);
      ctx.moveTo(drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(drawW * 0.46 - p.bank * 4, oy + drawH * 0.46 + slipLen);
      ctx.stroke();
    }

    // Animated billowing 1930s cream silk aviator scarf streaming behind Barnaby's cockpit
    const scarfLen = 22 + Math.min(14, speed * 0.04);
    const wave1 = Math.sin(p.scarfPhase) * 6.5 - p.bank * 6;
    const wave2 = Math.cos(p.scarfPhase * 1.18) * 9.5 - p.bank * 9;
    const scarfStartY = oy + drawH * 0.56;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1A1412';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(3, scarfStartY);
    ctx.quadraticCurveTo(3 + wave1 * 0.65, scarfStartY + scarfLen * 0.52, 3 + wave2, scarfStartY + scarfLen);
    ctx.stroke();
    ctx.strokeStyle = '#F4EFE6';
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(3, scarfStartY);
    ctx.quadraticCurveTo(3 + wave1 * 0.65, scarfStartY + scarfLen * 0.52, 3 + wave2, scarfStartY + scarfLen);
    ctx.stroke();

    // Spinning antique-brass propeller blur disk ahead of Barnaby's nose
    drawSpinningPropBlur(ctx, 0, oy + 5, 13, world.totalTime, 0, 56);

    // Select Barnaby's banking pose frame (0 = left bank, 1 = level, 2 = right bank)
    const frames = barnabySprite.frames;
    const frameIdx =
      frames && frames.length >= 3
        ? p.bank < -0.22
          ? 0
          : p.bank > 0.22
            ? 2
            : 1
        : -1;
    const activeFrame = frameIdx >= 0 && frames ? frames[frameIdx] : null;
    const pxScale = drawH / Math.max(1, barnabySprite.height);
    const fW = activeFrame ? Math.min(drawW * 1.28, activeFrame.width * pxScale) : drawW;
    const fH = activeFrame ? activeFrame.height * pxScale : drawH;
    const fOx = -fW * barnabySprite.pivotX;
    const fOy = -fH * barnabySprite.pivotY;

    ctx.drawImage(
      activeFrame ? activeFrame.canvas : barnabySprite.canvas,
      fOx,
      fOy,
      fW,
      fH
    );
    if (p.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.hitFlash / 0.14) * 0.38;
      ctx.drawImage(
        activeFrame ? activeFrame.hitFlash : barnabySprite.hitFlash,
        fOx,
        fOy,
        fW,
        fH
      );
      ctx.restore();
    }

    // Crisp warm-gold nose muzzle flash when firing ordnance
    if (recFrac > 0.3) {
      ctx.save();
      ctx.translate(0, oy + 2);
      ctx.scale(1, -1);
      drawMuzzleFlash(ctx, 0, 0, recFrac, '#F5B041', 10);
      ctx.restore();
    }
  } else {
    // Instant procedural fallback during initial image decode
    ctx.rotate(p.aimAngle);

    ctx.strokeStyle = '#F4EFE6';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(
      -15,
      Math.sin(p.scarfPhase) * 6,
      -26,
      Math.cos(p.scarfPhase * 1.2) * 8
    );
    ctx.stroke();

    const wingSpan = 24 * (1 - Math.abs(p.bank) * 0.16);

    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.moveTo(-14, -9);
    ctx.lineTo(-22, -10);
    ctx.lineTo(-22, 10);
    ctx.lineTo(-14, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#B91C1C';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-5, -wingSpan, 13, wingSpan * 2, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F4EFE6';
    ctx.beginPath();
    ctx.arc(1.5, -wingSpan + 6.5, 3.2, 0, Math.PI * 2);
    ctx.arc(1.5, wingSpan - 6.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#C68B36';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.quadraticCurveTo(14, -6.5, -18, -4.5);
    ctx.lineTo(-20, 0);
    ctx.lineTo(-18, 4.5);
    ctx.quadraticCurveTo(14, 6.5, 21, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3B2820';
    ctx.beginPath();
    ctx.arc(-2, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.ellipse(-3, -5.2, 3.2, 1.8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-3, 5.2, 3.2, 1.8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(1.2, -2, 1.5, 0, Math.PI * 2);
    ctx.arc(1.2, 2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 239, 230, 0.65)';
    ctx.lineWidth = 2.2;
    const propLen = 10 + Math.sin(p.propAngle) * 2;
    ctx.beginPath();
    ctx.moveTo(22, -propLen);
    ctx.lineTo(22, propLen);
    ctx.stroke();
  }

  ctx.restore();

  // Active Energy Shield cobalt shimmer ring around Barnaby's biplane
  if (p.maxShield > 0 && p.shield > 0) {
    const esFrac = Math.max(0.15, p.shield / p.maxShield);
    const recharging = p.shield < p.maxShield && p.esDelayTimer <= 0;
    const pulseAlpha =
      p.shieldFlash > 0
        ? 0.72
        : recharging
          ? 0.24 + Math.sin(world.totalTime * 9) * 0.1
          : 0.14 + esFrac * 0.16;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulseAlpha.toFixed(2)})`;
    ctx.lineWidth = p.shieldFlash > 0 ? 2.8 : 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();

    // Cathedral Refractor active shimmer (>60% ES: +Ordnance Damage & Armor Shred)
    if (world.defenseProfile.hasCathedralRefractor && p.shield / p.maxShield >= 0.6) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 36, world.totalTime * 1.2, world.totalTime * 1.2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // Solar Astrolabe Radiant Ward meridian halo while Energy Shield holds
  if (world.defenseProfile.hasSolarAstrolabe && p.shield > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-world.totalTime * 1.1);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    for (let k = 0; k < 4; k += 1) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Crisp emerald slipstream burst when Evading an incoming shot
  if (p.evadeRingTimer > 0) {
    const prog = 1 - p.evadeRingTimer / 0.42;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = `rgba(52, 211, 153, ${Math.max(0, (1 - prog) * 0.8).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + prog * 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sticky silk web snare feedback around Barnaby while slowed inside an Act 2 web patch
  if (p.webSlowed) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 26, world.totalTime * 1.4, world.totalTime * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E9D5FF';
    ctx.fillText('WEBBED', 0, 38);
    ctx.restore();
  }

  // Optional "Show hitbox core" visual aid (Settings → Visuals). Off by default.
  if (world.showHitboxCore) {
    const { lx, ly, rx, ry } = getPlayerWingEndpoints(p);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = PLAYER_WING_RADIUS * 2;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_HITBOX_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

export function renderEnemies(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas,
  usedTouchInput: boolean
): void {
  for (const e of world.enemies) {
    const handler = ENEMY_ARCHETYPES[e.kind];

    // Subtle brass target-lock ring when predictive auto-aim is actively tracking
    if (usedTouchInput && e.id === world.autoAimTargetId) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(world.totalTime * 1.4);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Specialized Sunken Apex abyssal teal-gold crown ring
    if (e.sunkenApex) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const aura = ctx.createRadialGradient(0, 0, e.radius * 0.35, 0, 0, e.radius + 38);
      aura.addColorStop(0, 'rgba(45, 212, 191, 0.30)');
      aura.addColorStop(0.65, 'rgba(20, 184, 166, 0.14)');
      aura.addColorStop(1, 'rgba(13, 148, 136, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(world.totalTime * 0.65);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([14, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (e.isStalker) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(-world.totalTime * 1.4);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (e.isConvoyPod) {
      const barge = world.enemies.find((u) => u.isConvoyBarge && u.hp > 0);
      if (barge) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 176, 65, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(barge.x, barge.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (e.isBountyRival) {
      // Live dotted golden theft-tether to the Escrow crate the Rival is diving to snatch
      if (e.rivalChasingLootId !== undefined) {
        const lootTarget = world.lootDrops.find((d) => d.id === e.rivalChasingLootId);
        if (lootTarget) {
          ctx.save();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -world.totalTime * 54;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(lootTarget.x, lootTarget.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(
            lootTarget.x,
            lootTarget.y,
            16 + Math.sin(world.totalTime * 12) * 3,
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        }
      }

      // Unmistakable counter-rotating crimson & gilded mercenary target reticle
      const rivalPulse = 0.5 + 0.5 * Math.sin(world.totalTime * 9.5);
      ctx.save();
      ctx.translate(e.x, e.y);
      const auraGrad = ctx.createRadialGradient(0, 0, e.radius * 0.4, 0, 0, e.radius + 26);
      auraGrad.addColorStop(0, `rgba(251, 191, 36, ${(0.24 + rivalPulse * 0.14).toFixed(2)})`);
      auraGrad.addColorStop(0.65, 'rgba(244, 63, 94, 0.14)');
      auraGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(world.totalTime * 2.1);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 15, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(-world.totalTime * 3.8);
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 22 + rivalPulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 crisp golden crosshair brackets
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.0;
      const tickIn = e.radius + 12;
      const tickOut = e.radius + 25;
      ctx.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * tickIn, Math.sin(a) * tickIn);
        ctx.lineTo(Math.cos(a) * tickOut, Math.sin(a) * tickOut);
      }
      ctx.stroke();
      ctx.restore();

      // Edge-clamped arrival/flank alert chevron while near or outside arena border
      const ab = world.arenaBounds;
      if (e.x < ab.minX + 36 || e.x > ab.maxX - 36) {
        const isLeft = e.x < (ab.minX + ab.maxX) * 0.5;
        const cx = isLeft ? ab.minX + 26 : ab.maxX - 26;
        const cy = Math.max(ab.minY + 60, Math.min(ab.maxY - 60, e.y));
        const dir = isLeft ? 1 : -1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = rivalPulse > 0.5 ? '#FDE047' : '#F43F5E';
        ctx.strokeStyle = '#0B111E';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dir * 14, 0);
        ctx.lineTo(-dir * 8, -10);
        ctx.lineTo(-dir * 4, 0);
        ctx.lineTo(-dir * 8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (e.isMiniboss && !handler.isBoss) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(world.totalTime * 0.85);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(-world.totalTime * 1.6);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.82)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (e.isElite && !handler.isBoss) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(-world.totalTime * 0.9);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Volatile Elites mutator visual signifier: pulsing unstable crimson ring & ember pips on live carriers
    if (
      hasActiveBountyMutator(world, 'volatile_elites') &&
      (e.isElite || e.isMiniboss) &&
      !handler.isBoss &&
      !e.isConvoyPod
    ) {
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 7.2 + e.id);
      const vRadius = e.radius + (e.isMiniboss ? 21 : 16) + pulse * 3;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(world.totalTime * 1.45);
      ctx.strokeStyle = `rgba(244, 63, 94, ${(0.52 + pulse * 0.36).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 2.4 : 1.9;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, vRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pulse > 0.65 ? '#FEF08A' : '#FB7185';
      const pipCount = e.isMiniboss ? 6 : 4;
      for (let pIdx = 0; pIdx < pipCount; pIdx += 1) {
        const pa = (pIdx / pipCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(pa) * vRadius, Math.sin(pa) * vRadius, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Void-Touched T2 Eclipse astrolabe indicator: crisp tarnished-gold arcs + fine diamond ticks
    // (No muddy purple radial glow — lets bespoke obsidian & kintsugi-gold silhouettes read cleanly)
    if (e.isTier2) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const haloR = handler.isBoss ? e.radius + 17 : e.radius + 8.5;
      const rot = world.totalTime * (handler.isBoss ? 0.38 : 0.62) + e.id * 0.6;

      ctx.save();
      ctx.rotate(rot);
      // Two sleek opposing tarnished-gold eclipse arcs
      ctx.strokeStyle = handler.isBoss
        ? 'rgba(235, 200, 120, 0.72)'
        : 'rgba(224, 188, 114, 0.56)';
      ctx.lineWidth = handler.isBoss ? 2.0 : 1.35;
      ctx.lineCap = 'round';
      for (let arc = 0; arc < 2; arc += 1) {
        const start = arc * Math.PI + 0.24;
        const end = start + Math.PI * 0.68;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, start, end);
        ctx.stroke();
      }

      // Bosses add a fine inner counter-arc in pale astral-ivory
      if (handler.isBoss) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([7, 9]);
        ctx.beginPath();
        ctx.arc(0, 0, haloR - 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // Subtle orbiting bone-gold diamond pips (2 on T2 mobs, 4 on T2 Bosses)
      const pipCount = handler.isBoss ? 4 : 2;
      const pipOrbit = -rot * 1.15;
      const pipSize = handler.isBoss ? 3.2 : 2.1;
      for (let m = 0; m < pipCount; m += 1) {
        const ang = pipOrbit + (m / pipCount) * Math.PI * 2;
        const mx = Math.cos(ang) * haloR;
        const my = Math.sin(ang) * haloR;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang + Math.PI * 0.25);
        ctx.fillStyle = m % 2 === 0 ? '#F5DFA4' : '#CBD5E1';
        ctx.fillRect(-pipSize * 0.5, -pipSize * 0.5, pipSize, pipSize);
        ctx.restore();
      }
      ctx.restore();
    }

    // Archetype underlay (sniper sightline telegraph, lunge vector, golden bullion aura, etc.)
    handler.drawUnderlay?.(ctx, e, world.totalTime, world.projectileOutlines);

    // Warm ember heat-haze underlay beneath Ignited enemies (paired with flame tongues drawn over the hull)
    if (e.igniteTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 13 + e.id);
      const heatGlow = ctx.createRadialGradient(0, 0, e.radius * 0.25, 0, 0, e.radius + 11);
      heatGlow.addColorStop(0, `rgba(251, 146, 60, ${0.18 + pulse * 0.1})`);
      heatGlow.addColorStop(0.68, `rgba(234, 88, 12, ${0.26 + pulse * 0.12})`);
      heatGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = heatGlow;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Metallic steel-silver hull armor rim when Endless Dark Armor Shell is intact
    if (e.armor > 0 && e.maxArmor > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const armorPct = Math.max(0.15, e.armor / e.maxArmor);
      const rimR = e.radius + (handler.isBoss ? 10 : 5.5);
      ctx.strokeStyle = `rgba(203, 213, 225, ${0.42 + armorPct * 0.36})`;
      ctx.lineWidth = handler.isBoss ? 3.0 : 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, rimR, 0, Math.PI * 2);
      ctx.stroke();

      // Traveling specular steel glint arc along armored plating
      const glintAng = world.totalTime * 1.4 + e.id * 1.3;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = handler.isBoss ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, rimR, glintAng, glintAng + Math.PI * 0.34);
      ctx.stroke();
      ctx.restore();
    } else if (e.armorBrokenTimer > 0) {
      // Cracked amber-white fracture ring during the brief +25% Armor-Broken vulnerability window
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 16 + e.id);
      const crackR = e.radius + (handler.isBoss ? 12 : 7);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 + pulse * 0.3})`;
      ctx.lineWidth = handler.isBoss ? 2.8 : 2.0;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, crackR, -world.totalTime * 2.4, -world.totalTime * 2.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Scorched molten-crack halo beneath targets vulnerable to Fire DoTs (Magma Mortar feedback)
    if (e.scorchedTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.35 + Math.sin(world.totalTime * 11 + e.id) * 0.14;
      ctx.strokeStyle = `rgba(249, 115, 22, ${pulse + 0.32})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        e.radius + 10,
        -world.totalTime * 1.8,
        -world.totalTime * 1.8 + Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Sundered crimson-ivory sigil ring beneath targets vulnerable to all damage (Soul-Shard Lance feedback)
    if (e.sunderTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = 'rgba(253, 164, 175, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        e.radius + 13,
        world.totalTime * 2.1,
        world.totalTime * 2.1 + Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Boss Phase-Transition Invulnerable Aegis hex ring (Arch-Baroness Nyx)
    if ((e.invulnTimer ?? 0) > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.55 + 0.3 * Math.sin(world.totalTime * 10);
      const shieldR = e.radius + 22;
      ctx.strokeStyle = `rgba(253, 230, 138, ${pulse.toFixed(2)})`;
      ctx.fillStyle = 'rgba(139, 92, 246, 0.14)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = world.totalTime * 0.8 + (k * Math.PI) / 3;
        const hx = Math.cos(a) * shieldR;
        const hy = Math.sin(a) * shieldR;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('INVULNERABLE', 0, -shieldR - 8);
      ctx.restore();
    } else if ((e.staggerTimer ?? 0) > 0) {
      // Post-Setpiece Stagger Punish halo (+35% damage taken)
      ctx.save();
      ctx.translate(e.x, e.y);
      const fracR = e.radius + 18;
      const pulse = 0.65 + 0.3 * Math.sin(world.totalTime * 16);
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3.0;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, fracR, -world.totalTime * 2.4, -world.totalTime * 2.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FDE047';
      ctx.fillText('STAGGERED · +35% DMG', 0, -fracR - 8);
      ctx.restore();
    } else if ((e.spawnWardTimer ?? 0) > 0) {
      // Deep Endless Dark brief Entry Ward (75% DR) shimmer ring
      ctx.save();
      ctx.translate(e.x, e.y);
      const maxW = Math.max(0.5, e.spawnWardMax ?? 1.8);
      const frac = Math.min(1, (e.spawnWardTimer ?? 0) / maxW);
      const wardR = e.radius + 14;
      const pulse = 0.45 + 0.25 * Math.sin(world.totalTime * 11);
      ctx.strokeStyle = `rgba(192, 132, 252, ${(pulse * (0.55 + frac * 0.45)).toFixed(2)})`;
      ctx.fillStyle = `rgba(139, 92, 246, ${(0.08 * frac).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, wardR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    let sprite = atlas.units[e.kind];
    if (e.kind === 'boss_nyx_void') {
      const tier = e.bossEvolutionTier ?? 1;
      if (tier >= 5 && atlas.units.boss_nyx_ascendant?.ready) {
        sprite = atlas.units.boss_nyx_ascendant;
      } else if (tier >= 3 && atlas.units.boss_nyx_awakened?.ready) {
        sprite = atlas.units.boss_nyx_awakened;
      }
    } else if (e.kind === 'boss_solarius_light') {
      if (e.phase === 3 && atlas.units.boss_solarius_zenith?.ready) {
        sprite = atlas.units.boss_solarius_zenith;
      } else if (e.phase === 2 && atlas.units.boss_solarius_choir?.ready) {
        sprite = atlas.units.boss_solarius_choir;
      }
    } else if (e.kind === 'boss_maw_leviathan') {
      if (e.phase === 3 && atlas.units.boss_maw_frenzy?.ready) {
        sprite = atlas.units.boss_maw_frenzy;
      } else if (e.phase === 2 && atlas.units.boss_maw_awakened?.ready) {
        sprite = atlas.units.boss_maw_awakened;
      }
    }
    const flash = e.hitFlash > 0;

    ctx.save();
    ctx.translate(e.x, e.y);

    if (sprite && sprite.ready) {
      handler.drawSprite(ctx, e, sprite, flash, world.totalTime);
    } else {
      ctx.rotate(e.angle);
      handler.drawProceduralFallback(ctx, e, flash);
    }

    ctx.restore();

    // Bastion British Shorthair: Rotating Frontal Solar Shield Arc (deflects non-piercing frontal fire)
    if (
      e.kind === 'light_bastion_shorthair' &&
      e.shieldArcAngle !== undefined &&
      e.shieldArcHalf !== undefined
    ) {
      const sR = e.radius + 10;
      const a0 = e.shieldArcAngle - e.shieldArcHalf;
      const a1 = e.shieldArcAngle + e.shieldArcHalf;
      ctx.save();
      ctx.translate(e.x, e.y);

      // Soft golden barrier aura
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, sR, a0, a1);
      ctx.stroke();

      // Solid gilded-ivory shield plate arc
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(0, 0, sR, a0, a1);
      ctx.stroke();

      // Crisp inner ivory highlight
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, sR - 1.5, a0 + 0.08, a1 - 0.08);
      ctx.stroke();

      // Riveted brass end-caps marking exact deflecting arc limits
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.2;
      for (const capA of [a0, a1]) {
        ctx.beginPath();
        ctx.arc(Math.cos(capA) * sR, Math.sin(capA) * sR, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Unmistakable multi-layered animated Burning Flame VFX drawn OVER burning enemies
    if (e.igniteTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const flameCount = handler.isBoss ? 7 : e.isElite ? 6 : 5;
      const span = e.radius * 0.78;
      const baseScale = handler.isBoss ? 1.35 : e.isElite ? 1.1 : 0.92;
      for (let fi = 0; fi < flameCount; fi += 1) {
        const norm = (fi / (flameCount - 1)) * 2 - 1;
        const phase = world.totalTime * (11.5 + (fi % 3) * 2.4) + e.id * 1.7 + fi * 1.3;
        const flicker = 0.78 + 0.34 * Math.sin(phase);
        const sway = Math.sin(phase * 0.75) * 3.2 * baseScale;
        const fx = norm * span + sway * 0.35;
        const fy = -e.radius * 0.12 + Math.abs(norm) * e.radius * 0.28;
        const fh = (12 + (1 - Math.abs(norm) * 0.45) * 8) * baseScale * flicker;
        const fw = (5.2 + (1 - Math.abs(norm) * 0.35) * 2.4) * baseScale;

        // Outer orange-red flame tongue
        ctx.fillStyle = 'rgba(234, 88, 12, 0.86)';
        ctx.beginPath();
        ctx.moveTo(fx - fw, fy);
        ctx.quadraticCurveTo(fx - fw * 0.55, fy - fh * 0.6, fx + sway, fy - fh);
        ctx.quadraticCurveTo(fx + fw * 0.55, fy - fh * 0.6, fx + fw, fy);
        ctx.quadraticCurveTo(fx, fy + fw * 0.5, fx - fw, fy);
        ctx.closePath();
        ctx.fill();

        // Inner amber-gold hot flame core
        ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
        ctx.beginPath();
        ctx.moveTo(fx - fw * 0.48, fy - 1);
        ctx.quadraticCurveTo(fx - fw * 0.2, fy - fh * 0.42, fx + sway * 0.65, fy - fh * 0.64);
        ctx.quadraticCurveTo(fx + fw * 0.2, fy - fh * 0.42, fx + fw * 0.48, fy - 1);
        ctx.closePath();
        ctx.fill();
      }

      // Rising glowing embers drifting off the burning hull
      const sparkCount = handler.isBoss ? 5 : 3;
      for (let si = 0; si < sparkCount; si += 1) {
        const cycle = (world.totalTime * 1.65 + e.id * 0.37 + si * (1 / sparkCount)) % 1;
        const sx = Math.sin(e.id * 2.3 + si * 2.7 + cycle * 4.2) * e.radius * 0.72;
        const sy = -e.radius * 0.15 - cycle * (e.radius * 0.95 + 16);
        const alpha = (1 - cycle) * 0.92;
        ctx.fillStyle = si % 2 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(251, 146, 60, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (1 - cycle * 0.5) * (handler.isBoss ? 2.6 : 1.9), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Cryo Rime visual overlay: faceted cyan-white frost shards growing around hull + crystal stack pips (1-5)
    const hasRime = (e.rimeStacks ?? 0) > 0 && (e.rimeTimer ?? 0) > 0;
    const hasCorroded = (e.corrodedStacks ?? 0) > 0 && (e.corrodedTimer ?? 0) > 0;
    if (hasRime) {
      const stacks = Math.min(5, e.rimeStacks ?? 0);
      const shardCount = Math.min(6, 1 + stacks);
      const pulse = stacks >= 4 ? 0.88 + 0.12 * Math.sin(world.totalTime * 16 + e.id) : 1;
      ctx.save();
      ctx.translate(e.x, e.y);

      // Subtle translucent frost-glaze wash + rim aura around chilled hull
      ctx.fillStyle = `rgba(186, 230, 253, ${(0.07 + stacks * 0.032).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.94, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(103, 232, 249, ${(0.24 + stacks * 0.1).toFixed(2)})`;
      ctx.lineWidth = 1.6 + stacks * 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.96, 0, Math.PI * 2);
      ctx.stroke();

      // Crystalline frost fracture lines across the hull at 2+ stacks
      if (stacks >= 2) {
        const crackCount = Math.min(4, stacks);
        ctx.strokeStyle =
          stacks >= 4
            ? `rgba(236, 254, 255, ${(0.52 * pulse).toFixed(2)})`
            : 'rgba(186, 230, 253, 0.36)';
        ctx.lineWidth = stacks >= 4 ? 1.15 : 0.9;
        ctx.beginPath();
        for (let ci = 0; ci < crackCount; ci += 1) {
          const ca = (ci / crackCount) * Math.PI * 2 + (e.id % 5) * 0.65;
          const r1 = e.radius * 0.22;
          const r2 = e.radius * 0.56;
          const r3 = e.radius * 0.88;
          ctx.moveTo(Math.cos(ca) * r1, Math.sin(ca) * r1);
          ctx.lineTo(Math.cos(ca + 0.24) * r2, Math.sin(ca + 0.24) * r2);
          ctx.lineTo(Math.cos(ca - 0.12) * r3, Math.sin(ca - 0.12) * r3);
        }
        ctx.stroke();
      }

      // Faceted crystalline ice spikes sprouting around hull perimeter
      for (let si = 0; si < shardCount; si += 1) {
        const a = (si / shardCount) * Math.PI * 2 + (e.id % 7) * 0.45;
        const baseR = e.radius * 0.78;
        const spikeLen = (6.5 + stacks * 1.9) * (handler.isBoss ? 1.45 : 1) * pulse;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = stacks >= 4 ? 'rgba(224, 242, 254, 0.88)' : 'rgba(186, 230, 253, 0.82)';
        ctx.strokeStyle = '#ECFEFF';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(baseR + spikeLen, 0);
        ctx.lineTo(baseR - 1, -3.2);
        ctx.lineTo(baseR - 3, 0);
        ctx.lineTo(baseR - 1, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Shimmering Shatter-ready 4-point frost glint at 4-5 stacks
      if (stacks >= 4) {
        const gAngle = world.totalTime * 1.8 + e.id;
        const gx = Math.cos(gAngle) * e.radius * 0.45;
        const gy = Math.sin(gAngle) * e.radius * 0.45;
        const gs = (4.5 + (stacks - 3) * 1.8) * pulse;
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(gx - gs, gy);
        ctx.lineTo(gx + gs, gy);
        ctx.moveTo(gx, gy - gs);
        ctx.lineTo(gx, gy + gs);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp cyan-ice diamond Rime stack pips
      const pipSpacing = 8.4;
      const startX = e.x - ((stacks - 1) * pipSpacing) * 0.5;
      const pipY = e.y + e.radius + (handler.isBoss ? 14 : 9);
      ctx.save();
      for (let pi = 0; pi < stacks; pi += 1) {
        const px = startX + pi * pipSpacing;
        const sz = (stacks >= 4 ? 3.8 : 3.2) * pulse;
        ctx.save();
        ctx.translate(px, pipY);
        ctx.rotate(Math.PI * 0.25);
        ctx.fillStyle = stacks >= 4 ? '#ECFEFF' : '#67E8F9';
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = 1.0;
        ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
        ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();
    }

    // Frozen crystalline ice shell (non-boss hard CC)
    const isFrozen = (e.frozenTimer ?? 0) > 0;
    const isFrostbound = (e.frostboundTimer ?? 0) > 0;
    const isFreezeImmune =
      ((e.freezeDrLevel ?? 0) >= 3 && (e.freezeDrTimer ?? 0) > 0) ||
      (e.frostboundImmunityTimer ?? 0) > 0;
    if (isFrozen) {
      const fr = e.radius * 1.14;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let hi = 0; hi < 6; hi += 1) {
        const ha = (hi / 6) * Math.PI * 2 + Math.PI / 6;
        const hx = Math.cos(ha) * fr;
        const hy = Math.sin(ha) * fr;
        if (hi === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Internal crystalline facet lines
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-fr * 0.55, -fr * 0.35);
      ctx.lineTo(fr * 0.45, fr * 0.4);
      ctx.moveTo(fr * 0.35, -fr * 0.52);
      ctx.lineTo(-fr * 0.3, fr * 0.55);
      ctx.stroke();
      ctx.restore();
    } else if (isFrostbound) {
      // Boss Frostbound aura: heavy glacial collar indicating -25% bullet emission rate
      const br = e.radius * 1.12;
      const pulse = 0.84 + 0.16 * Math.sin(world.totalTime * 10 + e.id);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = `rgba(125, 211, 252, ${(0.82 * pulse).toFixed(2)})`;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, br + 5, -world.totalTime * 0.8, -world.totalTime * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // ORD-R11: Visible cracked-frost DR immunity ring whenever Freeze DR level 3 or Frostbound immunity is active
    if (isFreezeImmune && !isFrozen && !isFrostbound) {
      const ir = e.radius * 1.09;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, ir, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, ir + 2.2, 0.25, Math.PI * 2 + 0.25);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Lightning Charge overlay: crackling electric arcs + 1-3 Charge stack pips (crits Discharge)
    const hasCharge = (e.chargeStacks ?? 0) > 0 && (e.chargeTimer ?? 0) > 0;
    if (hasCharge) {
      const cStacks = Math.min(3, e.chargeStacks ?? 0);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = 1.3;
      for (let ci = 0; ci < cStacks + 1; ci += 1) {
        const a0 = (ci / (cStacks + 1)) * Math.PI * 2 + world.totalTime * 5.2 + e.id;
        const a1 = a0 + 0.42;
        const rIn = e.radius * 0.78;
        const rOut = e.radius * (1.16 + 0.14 * Math.sin(world.totalTime * 24 + ci * 1.7));
        ctx.beginPath();
        ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        ctx.lineTo(Math.cos((a0 + a1) * 0.5) * rOut, Math.sin((a0 + a1) * 0.5) * rOut);
        ctx.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
        ctx.stroke();
      }
      ctx.restore();

      // Electric Charge stack pips above hull
      const cSpacing = 9.0;
      const cStartX = e.x - ((cStacks - 1) * cSpacing) * 0.5;
      const cPipY = e.y - e.radius - (handler.isBoss ? 14 : 9);
      ctx.save();
      for (let pi = 0; pi < cStacks; pi += 1) {
        const px = cStartX + pi * cSpacing;
        ctx.fillStyle = '#E0F2FE';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(px + 1.5, cPipY - 4.2);
        ctx.lineTo(px - 2.4, cPipY + 0.2);
        ctx.lineTo(px + 0.3, cPipY + 0.2);
        ctx.lineTo(px - 1.4, cPipY + 4.4);
        ctx.lineTo(px + 2.5, cPipY - 0.3);
        ctx.lineTo(px - 0.2, cPipY - 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Corrosive visual overlay: sizzling chartreuse hull-melt rim, rising bubbles + acid stack pips (1-5)
    if (hasCorroded) {
      const stacks = Math.min(5, e.corrodedStacks ?? 0);
      const pulse = stacks >= 5 ? 0.86 + 0.14 * Math.sin(world.totalTime * 15 + e.id) : 1;
      ctx.save();
      ctx.translate(e.x, e.y);

      // Sizzling translucent caustic wash rim (+ boiling pressure halo at 4-5 stacks)
      if (stacks >= 4) {
        ctx.fillStyle = `rgba(163, 230, 53, ${(0.07 + (stacks - 3) * 0.045 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.02, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(163, 230, 53, ${(0.24 + stacks * 0.1).toFixed(2)})`;
      ctx.lineWidth = 1.7 + stacks * 0.26;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 1.04, world.totalTime * 1.4 + e.id, world.totalTime * 1.4 + e.id + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Downward-dripping viscous chartreuse acid globules (distinct silhouette vs upward Ignite / radial Rime)
      const dripCount = Math.min(4, 1 + Math.ceil(stacks * 0.65));
      for (let di = 0; di < dripCount; di += 1) {
        const dCycle = (world.totalTime * 1.15 + e.id * 0.53 + di * (1 / dripCount)) % 1;
        const dx = ((di + 0.5) / dripCount - 0.5) * e.radius * 1.25;
        const startY = Math.sqrt(Math.max(0, e.radius * e.radius * 0.72 - dx * dx));
        const dropY = startY + dCycle * (10 + stacks * 2.2);
        const dropAlpha = (1 - dCycle * 0.75) * 0.85;
        ctx.strokeStyle = `rgba(163, 230, 53, ${(dropAlpha * 0.7).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dx, startY - 2);
        ctx.lineTo(dx, dropY);
        ctx.stroke();
        ctx.fillStyle = `rgba(190, 242, 100, ${dropAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dx, dropY, 1.85 + (1 - dCycle) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated rising chartreuse acid bubbles clinging to and lifting off the hull
      const bubbleCount = Math.min(6, 2 + stacks);
      for (let bi = 0; bi < bubbleCount; bi += 1) {
        const cycle = (world.totalTime * 1.35 + e.id * 0.41 + bi * (1 / bubbleCount)) % 1;
        const bx = Math.sin(e.id * 1.9 + bi * 2.4 + cycle * 3.1) * e.radius * 0.72;
        const by = e.radius * 0.35 - cycle * (e.radius * 1.25 + 12);
        const br = (2.1 + (bi % 2) * 1.1) * (0.7 + cycle * 0.45) * (handler.isBoss ? 1.35 : 1);
        const alpha = (1 - cycle * 0.85) * 0.88;
        ctx.fillStyle = `rgba(132, 204, 22, ${(alpha * 0.45).toFixed(2)})`;
        ctx.strokeStyle = `rgba(190, 242, 100, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = `rgba(236, 252, 203, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(bx - br * 0.28, by - br * 0.28, Math.max(0.6, br * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Glowing lime-green Corroded droplet stack pips (stacked neatly below Rime if both active)
      const pipSpacing = 8.4;
      const startX = e.x - ((stacks - 1) * pipSpacing) * 0.5;
      const pipY = e.y + e.radius + (handler.isBoss ? 14 : 9) + (hasRime ? 8.5 : 0);
      ctx.save();
      for (let pi = 0; pi < stacks; pi += 1) {
        const px = startX + pi * pipSpacing;
        const pr = (stacks >= 5 ? 2.5 : 2.15) * pulse;
        ctx.fillStyle = stacks >= 5 ? '#ECFCCB' : '#A3E635';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(px, pipY, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Compact Armor + HP bars & Enemy Level readout (Act Bosses & Minibosses use the top HUD Boss bar)
    if (!handler.isBoss && !e.isMiniboss) {
      const isTreasure = e.kind === 'treasure_cat';
      const isRival = Boolean(e.isBountyRival);
      const hasIntactArmor = e.maxArmor > 0 && e.armor > 0;
      const bw = isRival ? 90 : isTreasure ? 76 : Math.max(40, e.radius * 1.9);
      const bx = e.x - bw * 0.5;
      const by = e.y - e.radius - (isRival ? 36 : isTreasure ? 32 : 26);
      const showHpBar =
        isRival || isTreasure || e.hp < e.maxHp || hasIntactArmor || e.armorBrokenTimer > 0;
      if (showHpBar) {
        const barH = isRival ? 6.5 : isTreasure ? 5.5 : 4.5;
        ctx.fillStyle = 'rgba(11, 17, 30, 0.9)';
        ctx.fillRect(bx, by, bw, barH);
        if (isRival) {
          const rivalGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
          rivalGrad.addColorStop(0, '#F43F5E');
          rivalGrad.addColorStop(0.55, '#F59E0B');
          rivalGrad.addColorStop(1, '#FDE047');
          ctx.fillStyle = rivalGrad;
        } else {
          ctx.fillStyle = isTreasure ? '#FDE047' : e.isElite ? '#F59E0B' : '#FB3640';
        }
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), barH);
        if (isRival) {
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, bw, barH);
          // Sleek escape countdown bar seated right below Rival HP bar
          const maxEsc = Math.max(1, e.rivalMaxEscapeTimer ?? 15);
          const escFrac = Math.max(0, Math.min(1, (e.rivalEscapeTimer ?? 0) / maxEsc));
          const timerY = by + barH + 2;
          ctx.fillStyle = 'rgba(11, 17, 30, 0.85)';
          ctx.fillRect(bx, timerY, bw, 3.2);
          ctx.fillStyle = escFrac < 0.25 ? '#FB7185' : '#38BDF8';
          ctx.fillRect(bx, timerY, bw * escFrac, 3.2);
        }
      }
      // Riveted steel-silver Armor Shell bar seated directly above HP bar
      if (hasIntactArmor) {
        const armorY = by - 5.5;
        const armorW = bw * Math.max(0, Math.min(1, e.armor / e.maxArmor));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(bx, armorY, bw, 3.8);
        const armorGrad = ctx.createLinearGradient(bx, armorY, bx + bw, armorY);
        armorGrad.addColorStop(0, '#94A3B8');
        armorGrad.addColorStop(0.55, '#E2E8F0');
        armorGrad.addColorStop(1, '#F8FAFC');
        ctx.fillStyle = armorGrad;
        ctx.fillRect(bx, armorY, armorW, 3.8);
        // Subtle rivet divider ticks
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(bx + bw * 0.33, armorY, 1, 3.8);
        ctx.fillRect(bx + bw * 0.66, armorY, 1, 3.8);
      }
      const stageAreaLevel =
        world.activeBounty?.scaling.enemyLevel ??
        world.activeStage?.areaLevel ??
        e.level;
      const levelDiffersFromStage = e.level !== stageAreaLevel;
      const showEnemyLabel =
        isRival ||
        isTreasure ||
        e.isElite ||
        levelDiffersFromStage ||
        e.armorBrokenTimer > 0;
      if (showEnemyLabel) {
        ctx.font = isRival
          ? '700 11px "JetBrains Mono", monospace'
          : '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        const labelY = hasIntactArmor ? by - 9 : by - 5;
        if (isRival) {
          const remSec = Math.max(0, e.rivalEscapeTimer ?? 0).toFixed(1);
          const stolen = world.activeBounty?.rivalStolenCount ?? 0;
          const rivalTag =
            (e.rivalEscapeTimer ?? 0) <= 0
              ? 'RIVAL FLEEING!'
              : stolen > 0
                ? `RIVAL HUNTER · ${remSec}s · ×${stolen}`
                : `RIVAL HUNTER · ${remSec}s`;
          ctx.fillStyle = 'rgba(11, 17, 30, 0.9)';
          ctx.fillText(rivalTag, e.x + 1, labelY + 1);
          ctx.fillStyle = '#FDE047';
          ctx.fillText(rivalTag, e.x, labelY);
        } else {
          ctx.fillStyle = isTreasure
            ? '#FDE047'
            : e.armorBrokenTimer > 0
              ? '#FDE047'
              : e.isElite
                ? '#F5B041'
                : e.isTier2
                  ? '#E9D5FF'
                  : 'rgba(226, 232, 240, 0.85)';
          const tierPrefix = e.isTier2 ? 'VOID ' : '';
          const brokenSuffix = e.armorBrokenTimer > 0 ? ' · BROKEN' : '';
          let tag = '';
          if (isTreasure) {
            tag = `TREASURE Lv ${e.level}`;
          } else if (e.isElite) {
            tag = `${tierPrefix}ELITE Lv ${e.level}${brokenSuffix}`;
          } else if (levelDiffersFromStage) {
            tag = `${tierPrefix}Lv ${e.level}${brokenSuffix}`;
          } else if (e.armorBrokenTimer > 0) {
            tag = 'BROKEN';
          }
          if (tag) {
            ctx.fillText(tag, e.x, labelY);
          }
        }
      }
    }
  }
}
