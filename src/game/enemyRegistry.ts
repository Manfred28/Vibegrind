import { bossRookHandler } from './enemies/rookDuelBoss';
import type { EnemyKind } from './engineState';
import {
  bossZeppelinHandler,
  calicoBomberHandler,
  siameseSniperHandler,
  tabbyScoutHandler,
} from './enemies/act1SkyArmada';
import {
  bossArachneHandler,
  spiderFangHandler,
  spiderSkitterHandler,
  spiderWeaverHandler,
} from './enemies/act2SpiderCats';
import {
  bossIgnisHandler,
  magmaCaracalHandler,
  magmaLynxHandler,
  magmaTortieHandler,
} from './enemies/act3MoltenCats';
import {
  bossPurrditionHandler,
  hellGargoyleHandler,
  hellImpHandler,
  hellWarlockHandler,
} from './enemies/act4SanctumCats';
import {
  bossNyxVoidHandler,
  eldritchMawcatHandler,
  eldritchOcularHandler,
  voidMaineCoonHandler,
  voidSphynxHandler,
  voidTuxedoHandler,
} from './enemies/endlessDarkVoid';
import {
  voidLocustHandler,
  voidMiteHandler,
} from './enemies/endlessDarkSwarms';
import { treasureCatHandler } from './enemies/treasureCat';
import { bossMawLeviathanHandler } from './enemies/mawBoss';
import {
  lightBastionShorthairHandler,
  lightOracleBirmanHandler,
  lightSeraphRagdollHandler,
} from './enemies/eternalLightCelestials';
import { bossSolariusLightHandler } from './enemies/solariusBoss';
import { bossVaultKingHandler } from './enemies/vaultKingBoss';
import type { EnemyArchetypeHandler } from './enemies/types';

export { TREASURE_CAT_SPEED } from './enemies/types';
export type {
  EnemyArchetypeHandler,
  EnemyBehaviorContext,
  EnemySpawnContext,
  EnemySpawnInit,
} from './enemies/types';

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetypeHandler> = {
  tabby_scout: tabbyScoutHandler,
  calico_bomber: calicoBomberHandler,
  siamese_sniper: siameseSniperHandler,
  spider_skitter: spiderSkitterHandler,
  spider_weaver: spiderWeaverHandler,
  spider_fang: spiderFangHandler,
  magma_lynx: magmaLynxHandler,
  magma_tortie: magmaTortieHandler,
  magma_caracal: magmaCaracalHandler,
  hell_imp: hellImpHandler,
  hell_gargoyle: hellGargoyleHandler,
  hell_warlock: hellWarlockHandler,
  void_sphynx: voidSphynxHandler,
  void_maine_coon: voidMaineCoonHandler,
  void_tuxedo: voidTuxedoHandler,
  eldritch_mawcat: eldritchMawcatHandler,
  eldritch_ocular: eldritchOcularHandler,
  void_mite: voidMiteHandler,
  void_locust: voidLocustHandler,
  light_seraph_ragdoll: lightSeraphRagdollHandler,
  light_bastion_shorthair: lightBastionShorthairHandler,
  light_oracle_birman: lightOracleBirmanHandler,
  treasure_cat: treasureCatHandler,
  boss_zeppelin: bossZeppelinHandler,
  boss_arachne: bossArachneHandler,
  boss_ignis: bossIgnisHandler,
  boss_purrdition: bossPurrditionHandler,
  boss_nyx_void: bossNyxVoidHandler,
  boss_maw_leviathan: bossMawLeviathanHandler,
  boss_solarius_light: bossSolariusLightHandler,
  boss_vault_king: bossVaultKingHandler,
  boss_rook: bossRookHandler,
};
