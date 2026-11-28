// timeout.js — timed intrinsics and timers.
// C ref: timeout.c
//
// Ported so far: nh_timeout() (luck timeout, the uprops countdown and the
// timeout cases that can occur with what the JS port sets so far), the
// generic timer queue (start_timer() ... relink_timers()) and the egg and
// figurine timer attachment.

import { is_flyer, nolimbs, cantvomit } from './mondata.js';
import { vobj_at, verbalize, urgent_pline } from './display.js';
import { inv_weight } from './hack.js';
import { wake_nearby } from './mon.js';
import { is_ice } from './dig.js';
import { sobj_at as sobj_at_to } from './makemon.js';
import { doname, makeplural, vtense } from './objnam.js';
import { FROMOUTSIDE, WT_NOISY_INV, FOOT } from './const.js';
import { CORPSE, ROCK } from './objects.js';
import { PM_COCKATRICE, PM_CHICKATRICE } from './monsters.js';
import { game } from './gstate.js';
import { you_unwere } from './were.js';
import * as P from './const.js';
import { rnd } from './rng.js';
import { MAX_EGG_HATCH_TIME } from './const.js';
import { TIMER_NONE, TIMER_LEVEL, TIMER_GLOBAL, TIMER_OBJECT, TIMER_MONSTER,
         NUM_TIMER_KINDS, ROT_ORGANIC, ROT_CORPSE, REVIVE_MON, ZOMBIFY_MON,
         BURN_OBJECT, HATCH_EGG, FIG_TRANSFORM, SHRINK_GLOB, MELT_ICE_AWAY,
         NUM_TIME_FUNCS, RANGE_LEVEL, RANGE_GLOBAL, COUNTING, WRITING, FREEING,
         NHF_BONESFILE } from './const.js';
import { Sfo, Sfi } from './sfbase.js';
import { new_light_source, del_light_source, candle_light_range } from './light.js';
import { get_obj_location } from './shk.js';
import { Yname2 as Yname2_to, xname as xname_to, an as an_to } from './objnam.js';
import { You_see as You_see_to, Your as Your_to } from './display.js';
import { s_suffix as s_suffix_to, upstart } from './hacklib.js';
import { Monnam as Monnam_to } from './do_name.js';
import { cansee as cansee_to } from './vision.js';
import { Shk_Your as Shk_Your_to } from './shk.js';
import { weight as weight_to, obj_extract_self as obj_extract_self_to } from './mkobj.js';
import { m_at as m_at_to } from './makemon.js';
import { obfree as obfree_to, useupall as useupall_to } from './invent.js';
import { maybe_unhide_at as maybe_unhide_at_to, restartcham } from './mon.js';
import { LS_OBJECT, CONTAINED_TOO, BURIED_TOO } from './const.js';
import { MAGIC_LAMP as O_MAGIC_LAMP, POT_OIL as O_POT_OIL, BRASS_LANTERN as O_BRASS_LANTERN,
         OIL_LAMP as O_OIL_LAMP, CANDELABRUM_OF_INVOCATION as O_CANDELABRUM_OF_INVOCATION,
         TALLOW_CANDLE as O_TALLOW_CANDLE, WAX_CANDLE as O_WAX_CANDLE } from './objects.js';
import { rot_organic, rot_corpse } from './dig.js';
import { revive_mon, zombify_mon, melt_ice_away, buzz } from './zap.js';
import { shrink_glob } from './mkobj.js';
import { fig_transform } from './apply.js';
import { pline, You_hear } from './display.js';
import {
    FULL_MOON, TIMEOUT, LAST_PROP, STONED, SLIMED, VOMITING, STRANGLED, SICK,
    LEVITATION, PASSES_WALLS, MAGICAL_BREATHING, SLEEPY, FAST, FUMBLING,
    FLYING, INTRINSIC, WOUNDED_LEGS, CONFUSION, STUNNED, BLINDED, DEAF,
    INVIS, SEE_INVIS, HALLUC, HALLUC_RES, FIRE_RES, WWALKING, ACID_RES,
    STONE_RES, DISPLACED, WARN_OF_MON, PROT_FROM_SHAPE_CHANGERS,
    DETECT_MONSTERS, GLIB,
} from './const.js';
import { newsym, see_monsters } from './display.js';
import { set_itimeout, make_confused, make_stunned, make_blinded, make_deaf,
         make_hallucinated, make_glib, set_mimic_blocking } from './potion.js';
import {
    Fire_resistance, Stunned, Confusion, Blind, Halluc_resistance, Hallucination, Deaf,
    See_invisible, Invis, HWwalking, EWwalking, Breathless, Protection_from_shape_changers,
    Acid_resistance, Stone_resistance, Unaware, Displaced, Warn_of_mon
} from './youprop.js';
import { Role_if } from './const.js';

/* C ref: youprop.h -- (H* || E*) for the timeout cases; Blind */
import { PM_ARCHEOLOGIST, AD_ELEC } from './monsters.js';
import { FEDORA, LUCKSTONE } from './objects.js';
import { stone_luck } from './attrib.js';
import { carrying } from './invent.js';
import { heal_legs, unconscious } from './trap.js';
import { stop_occupation } from './allmain.js';
import { nomul } from './hack.js';
import { Popeye, morehungry, vomit, eating_dangerous_corpse } from './eat.js';
import { wielding_corpse, toggle_displacement } from './do_wear.js';
import { make_vomiting, make_slimed, make_stoned, incr_itimeout } from './potion.js';
import { exercise } from './attrib.js';
import { A_DEX, A_CON, A_STR, NECK, FAINTING, SICK_NONVOMITABLE, M_AP_MONSTER,
         KILLED_BY_AN, ACCESSIBLE, SLEEP_RES } from './const.js';
import { mons, M1_NOLIMBS, M1_BREATHLESS, S_RODENT, PM_ROCK_MOLE, PM_WOODCHUCK,
         PM_GREEN_SLIME } from './monsters.js';
import { rn2, rn1, d } from './rng.js';
import { body_part } from './insight.js';
import { hcolor, rndmonnam } from './do_name.js';
import { You } from './display.js';
import { is_pool, is_lava } from './makemon.js';
import { Is_waterlevel } from './const.js';
import { surface } from './iactions.js';
import { region_danger } from './region.js';
import { an } from './objnam.js';
import { spec_ability, SPFX_LUCK, artifact_light } from './artifact.js';
import { done as done_to } from './end.js';
import { killer as killer_to } from './topten.js';
import { find_delayed_killer as find_delayed_killer_to, dealloc_killer as dealloc_killer_to,
         make_sick as make_sick_to } from './potion.js';
import { I_SPECIAL as I_SPECIAL_TO, NO_KILLER_PREFIX as NO_KILLER_PREFIX_TO,
         KILLED_BY as KILLED_BY_TO, KILLED_BY_AN as KILLED_BY_AN_TO,
         STONING as STONING_TO, DIED as DIED_TO, POISONING as POISONING_TO,
         SICK_NONVOMITABLE as SICK_NONVOMITABLE_TO, SICK_ALL as SICK_ALL_TO,
         A_CON as A_CON_TO } from './const.js';
import { AMULET_OF_STRANGULATION as AMULET_OF_STRANGULATION_TO } from './objects.js';
import { useup as useup_to } from './invent.js';
import { ACURR as ACURR_to, adjattrib as adjattrib_to } from './attrib.js';
import { urgent_pline as urgent_pline_to } from './display.js';
import { name_to_mon as name_to_mon_to } from './mondata.js';
import { LOW_PM as LOW_PM_TO } from './const.js';
import { mons as mons_to, M2_PNAME as M2_PNAME_TO, G_UNIQ as G_UNIQ_TO } from './monsters.js';
import { the as the_to } from './iactions.js';
import { UNCHANGING, W_SADDLE, DISMOUNT_FELL } from './const.js';
import { is_were } from './mondata.js';
import { rehumanize } from './polyself.js';
import { float_down } from './trap.js';
import { instapetrify } from './trap.js';
import { highc } from './hacklib.js';
import { NEUTRAL } from './const.js';
import { which_armor } from './worn.js';
import { dismount_steed } from './steed.js';
import { x_monnam as x_monnam_to } from './do_name.js';
import { ARTICLE_THE as ARTICLE_THE_TO, SUPPRESS_SADDLE as SUPPRESS_SADDLE_TO } from './const.js';
import { NODIAG as NODIAG_to } from './hacklib.js';
import { confdir as confdir_to } from './hack.js';
import { hurtle as hurtle_to } from './dothrow.js';
import { mhe } from './mhitu.js';
import { Your } from './display.js';
import { deferred_decor } from './pickup.js';
/* slimed_to_death() */
import { polymon as polymon_st } from './polyself.js';
import { emits_light as emits_light_st } from './mondata.js';
import { Upolyd as Upolyd_st } from './const.js';
import { LS_MONSTER as LS_MONSTER_ST, TURNED_SLIME as TURNED_SLIME_ST,
         GENOCIDED as GENOCIDED_ST,
         PLNMSG_OK_DONT_DIE as PLNMSG_OK_DONT_DIE_ST } from './const.js';
/* hatch_egg() */
import { NON_PM as NON_PM_HE, NO_MINVENT as NO_MINVENT_HE, MM_NOMSG as MM_NOMSG_HE,
         G_GENOD as G_GENOD_HE, G_EXTINCT as G_EXTINCT_HE } from './const.js';
import { S_DRAGON as S_DRAGON_HE, MS_SILENT as MS_SILENT_HE } from './monsters.js';
import { big_to_little as big_to_little_he } from './mondata.js';
import { enexto as enexto_he } from './teleport.js';
import { makemon as makemon_he, hideunder_async as hideunder_async_he } from './makemon.js';
import { tamedog as tamedog_he } from './dog.js';
import { m_monnam as m_monnam_he, a_monnam as a_monnam_he } from './do_name.js';
import { locomotion as locomotion_he } from './trap.js';
import { ing_suffix as ing_suffix_he } from './hacklib.js';
import { cry_sound as cry_sound_he } from './sounds.js';
import { canseemon as canseemon_he, You_feel as You_feel_he } from './display.js';
import { learn_egg_type as learn_egg_type_he } from './polyself.js';
import { container_weight as container_weight_he } from './mkobj.js';
import { arti_light_radius } from './light.js';
import { find_ac } from './u_init.js';
import { Norep } from './display.js';

// C ref: timeout.c propertynames[]
/* used by wizard mode #timeout and #wizintrinsic; order by 'interest'
   for timeout countdown, where most won't occur in normal play */
const propertynames = [
    { prop_num: P.INVULNERABLE, prop_name: "invulnerable" },
    { prop_num: P.STONED, prop_name: "petrifying" },
    { prop_num: P.SLIMED, prop_name: "becoming slime" },
    { prop_num: P.STRANGLED, prop_name: "strangling" },
    { prop_num: P.SICK, prop_name: "fatally sick" },
    { prop_num: P.STUNNED, prop_name: "stunned" },
    { prop_num: P.CONFUSION, prop_name: "confused" },
    { prop_num: P.HALLUC, prop_name: "hallucinating" },
    { prop_num: P.BLINDED, prop_name: "blinded" },
    { prop_num: P.DEAF, prop_name: "deafness" },
    { prop_num: P.VOMITING, prop_name: "vomiting" },
    { prop_num: P.GLIB, prop_name: "slippery fingers" },
    { prop_num: P.WOUNDED_LEGS, prop_name: "wounded legs" },
    { prop_num: P.SLEEPY, prop_name: "sleepy" },
    { prop_num: P.TELEPORT, prop_name: "teleporting" },
    { prop_num: P.POLYMORPH, prop_name: "polymorphing" },
    { prop_num: P.LEVITATION, prop_name: "levitating" },
    { prop_num: P.FAST, prop_name: "very fast" },
    { prop_num: P.CLAIRVOYANT, prop_name: "clairvoyant" },
    { prop_num: P.DETECT_MONSTERS, prop_name: "monster detection" },
    { prop_num: P.SEE_INVIS, prop_name: "see invisible" },
    { prop_num: P.INVIS, prop_name: "invisible" },
    /* temporary acid resistance and stone resistance can come from eating */
    { prop_num: P.ACID_RES, prop_name: "acid resistance" },
    { prop_num: P.STONE_RES, prop_name: "stoning resistance" },
    /* timed displacement is possible via eating a displacer beast corpse */
    { prop_num: P.DISPLACED, prop_name: "displaced" },
    /* timed pass-walls is a potential prayer result if surrounded by stone
       with nowhere to be safely teleported to */
    { prop_num: P.PASSES_WALLS, prop_name: "pass thru walls" },
    /* likewise for magical breathing vs poison gas regions */
    { prop_num: P.MAGICAL_BREATHING, prop_name: "magical breathing" },
    /* timed fire resistance and water walking are possible in explore mode
       (as well as in wizard mode) after life-saving in lava if it fails to
       teleport the hero to safety and player declines to die */
    { prop_num: P.WWALKING, prop_name: "water walking" },
    { prop_num: P.FIRE_RES, prop_name: "fire resistance" },
    /*
     * Properties beyond here don't have timed values during normal play,
     * so there's not much point in trying to order them sensibly.
     * They're either on or off based on equipment, role, actions, &c,
     * but in wizard mode, #wizintrinsic can give them as timed effects.
     */
    { prop_num: P.COLD_RES, prop_name: "cold resistance" },
    { prop_num: P.SLEEP_RES, prop_name: "sleep resistance" },
    { prop_num: P.DISINT_RES, prop_name: "disintegration resistance" },
    { prop_num: P.SHOCK_RES, prop_name: "shock resistance" },
    { prop_num: P.POISON_RES, prop_name: "poison resistance" },
    { prop_num: P.DRAIN_RES, prop_name: "drain resistance" },
    { prop_num: P.SICK_RES, prop_name: "sickness resistance" },
    { prop_num: P.ANTIMAGIC, prop_name: "magic resistance" },
    { prop_num: P.HALLUC_RES, prop_name: "hallucination resistance" },
    { prop_num: P.BLND_RES, prop_name: "light-induced blindness resistance" },
    { prop_num: P.FUMBLING, prop_name: "fumbling" },
    { prop_num: P.HUNGER, prop_name: "voracious hunger" },
    { prop_num: P.TELEPAT, prop_name: "telepathic" },
    { prop_num: P.WARNING, prop_name: "warning" },
    { prop_num: P.WARN_OF_MON, prop_name: "warn: monster type or class" },
    { prop_num: P.WARN_UNDEAD, prop_name: "warn: undead" },
    { prop_num: P.SEARCHING, prop_name: "searching" },
    { prop_num: P.INFRAVISION, prop_name: "infravision" },
    { prop_num: P.ADORNED, prop_name: "adorned (+/- Cha)" },
    { prop_num: P.STEALTH, prop_name: "stealthy" },
    { prop_num: P.AGGRAVATE_MONSTER, prop_name: "monster aggravation" },
    { prop_num: P.CONFLICT, prop_name: "conflict" },
    { prop_num: P.JUMPING, prop_name: "jumping" },
    { prop_num: P.TELEPORT_CONTROL, prop_name: "teleport control" },
    { prop_num: P.FLYING, prop_name: "flying" },
    { prop_num: P.SWIMMING, prop_name: "swimming" },
    { prop_num: P.SLOW_DIGESTION, prop_name: "slow digestion" },
    { prop_num: P.HALF_SPDAM, prop_name: "half spell damage" },
    { prop_num: P.HALF_PHDAM, prop_name: "half physical damage" },
    { prop_num: P.REGENERATION, prop_name: "HP regeneration" },
    { prop_num: P.ENERGY_REGENERATION, prop_name: "energy regeneration" },
    { prop_num: P.PROTECTION, prop_name: "extra protection" },
    { prop_num: P.PROT_FROM_SHAPE_CHANGERS, prop_name: "protection from shape changers" },
    { prop_num: P.POLYMORPH_CONTROL, prop_name: "polymorph control" },
    { prop_num: P.UNCHANGING, prop_name: "unchanging" },
    { prop_num: P.REFLECTING, prop_name: "reflecting" },
    { prop_num: P.FREE_ACTION, prop_name: "free action" },
    { prop_num: P.FIXED_ABIL, prop_name: "fixed abilities" },
    { prop_num: P.LIFESAVED, prop_name: "life will be saved" },
    { prop_num: 0, prop_name: null },
];

// C ref: timeout.c property_by_index()
/* returns the property's name and sets propertynum.v to its number */
export function property_by_index(idx, propertynum) {
    if (!(idx >= 0 && idx < propertynames.length)) /* IndexOkT() */
        idx = propertynames.length - 1;

    if (propertynum)
        propertynum.v = propertynames[idx].prop_num;
    return propertynames[idx].prop_name;
}

// C ref: artifact.c confers_luck()
export function confers_luck(obj) {
    /* might as well check for this too */
    if (obj.otyp === LUCKSTONE)
        return true;
    return !!(obj.oartifact && spec_ability(obj, SPFX_LUCK));
}

/* u.uprops[p] for the dialogue functions (nh_timeout() shadows the
   module's P namespace with u.uprops) */
function up(p) { return game.u.uprops[p]; }
/* C ref: color.h NH_BLUE, NH_GREEN (color names for hcolor()) */
const NH_BLUE = "blue", NH_GREEN = "green";

// C ref: timeout.c stoned_texts[], stoned_dialogue()
const stoned_texts = [
    "You are slowing down.",            /* 5 */
    "Your limbs are stiffening.",       /* 4 */
    "Your limbs have turned to stone.", /* 3 */
    "You have turned to stone.",        /* 2 */
    "You are a statue.",                /* 1 */
];

async function stoned_dialogue() {
    const g = game;
    const i = (up(STONED).intrinsic & TIMEOUT);

    if (i > 0 && i <= stoned_texts.length) {
        let buf = stoned_texts[stoned_texts.length - i];
        if (nolimbs(g.youmonst.data) && buf.includes("limbs"))
            buf = buf.replace("limbs", "extremities"); /* strsubst() */
        await urgent_pline(buf);
    }
    switch (i) {
    case 5: /* slowing down */
        up(FAST).intrinsic = 0; /* HFast = 0L */
        if (g.multi > 0)
            nomul(0);
        break;
    case 4: /* limbs stiffening */
        /* just one move left to save oneself so quit fiddling around;
           don't stop attempt to eat tin--might be lizard or acidic */
        if (!Popeye(STONED))
            await stop_occupation();
        if (g.multi > 0)
            nomul(0);
        break;
    case 3: /* limbs turned to stone */
        await stop_occupation();
        nomul(-3); /* can't move anymore */
        g.multi_reason = "getting stoned";
        g.nomovemsg = "You can move again."; /* not unconscious */
        /* "your limbs have turned to stone" so terminate wounded legs */
        if ((up(WOUNDED_LEGS).intrinsic || up(WOUNDED_LEGS).extrinsic)
            && !g.u.usteed)
            await heal_legs(2);
        break;
    case 2: /* turned to stone */
        if ((up(DEAF).intrinsic & TIMEOUT) > 0
            && (up(DEAF).intrinsic & TIMEOUT) < 5)
            set_itimeout(DEAF, 5); /* avoid Hear_again at tail end */
        /* if also vomiting or turning into slime, stop those (no messages) */
        if (up(VOMITING).intrinsic)
            await make_vomiting(0, false);
        if (up(SLIMED).intrinsic)
            await make_slimed(0, null);
        break;
    default:
        break;
    }
    await exercise(A_DEX, false);
}

// C ref: timeout.c vomiting_texts[], vomiting_dialogue()
/* hero is getting sicker and sicker prior to vomiting */
const vomiting_texts = [
    "are feeling mildly nauseated.", /* 14 */
    "feel slightly confused.",       /* 11 */
    "can't seem to think straight.", /* 8 */
    "feel incredibly sick.",         /* 5 */
    "are about to vomit.",           /* 2 */
];

async function vomiting_dialogue() {
    const g = game;
    let txt = null;
    const v = (up(VOMITING).intrinsic & TIMEOUT);

    /* note: nhtimeout() hasn't decremented timed properties for the
       current turn yet, so we use Vomiting-1 here */
    switch (v - 1) {
    case 14:
        txt = vomiting_texts[0];
        break;
    case 11:
        txt = vomiting_texts[1];
        if (txt.includes(" confused")
            && (up(CONFUSION).intrinsic || up(CONFUSION).extrinsic))
            txt = txt.replace(" confused", " more confused");
        break;
    case 6:
        await make_stunned((up(STUNNED).intrinsic & TIMEOUT) + d(2, 4), false);
        if (!Popeye(VOMITING))
            await stop_occupation();
        /*FALLTHRU*/
    // eslint-disable-next-line no-fallthrough
    case 9:
        await make_confused((up(CONFUSION).intrinsic & TIMEOUT) + d(2, 4), false);
        if (g.multi > 0)
            nomul(0);
        break;
    case 8:
        txt = vomiting_texts[2];
        if (txt.includes(" think")
            && (up(STUNNED).intrinsic || up(STUNNED).extrinsic))
            txt = txt.replace("can't seem to ", "can't ");
        break;
    case 5:
        txt = vomiting_texts[3];
        break;
    case 2:
        txt = vomiting_texts[4];
        if (cantvomit(g.youmonst.data))
            txt = "gag uncontrollably.";
        else if (Hallucination())
            /* "hurl" is short for "hurl chunks" which is slang for
               relatively violent vomiting... */
            txt = "are about to hurl!";
        break;
    case 0:
        await stop_occupation();
        if (!cantvomit(g.youmonst.data)) {
            await morehungry(20);
            /* case 2 used to be "You suddenly vomit!" ... give one here to
               have more specific point at which hero became unable to move */
            if (g.u.uhs < FAINTING)
                await You(`${!Hallucination() ? "vomit" : "hurl chunks"}!`);
        }
        await vomit();
        break;
    default:
        break;
    }
    if (txt)
        await You(txt); /* You1(txt) */
    await exercise(A_CON, false);
}

// C ref: timeout.c sleep_dialogue()
async function sleep_dialogue() {
    const i = (up(SLEEPY).intrinsic & TIMEOUT);

    if (i === 4)
        await You("yawn.");
}

// C ref: timeout.c choke_texts[], choke_texts2[], choke_dialogue()
const choke_texts = [
    "You find it hard to breathe.",
    "You're gasping for air.",
    "You can no longer breathe.",
    "You're turning %s.",
    "You suffocate.",
];

const choke_texts2 = [
    "Your %s is becoming constricted.",
    "Your blood is having trouble reaching your brain.",
    "The pressure on your %s increases.",
    "Your consciousness is fading.",
    "You suffocate.",
];

async function choke_dialogue() {
    const i = (up(STRANGLED).intrinsic & TIMEOUT);

    if (i > 0 && i <= choke_texts.length) {
        if (Breathless() || !rn2(50)) {
            await urgent_pline(choke_texts2[choke_texts2.length - i]
                               .replace("%s", body_part(NECK)));
        } else {
            const str = choke_texts[choke_texts.length - i];

            if (str.includes('%'))
                await urgent_pline(str.replace("%s", hcolor(NH_BLUE)));
            else
                await urgent_pline(str);
            await stop_occupation();
        }
    }
    await exercise(A_STR, false);
}

// C ref: timeout.c sickness_texts[], sickness_dialogue()
const sickness_texts = [
    "Your illness feels worse.",
    "Your illness is severe.",
    "You are at Death's door.",
];

async function sickness_dialogue() {
    const j = (up(SICK).intrinsic & TIMEOUT), i = Math.trunc(j / 2);

    if (i > 0 && i <= sickness_texts.length && (j % 2) !== 0) {
        let buf = sickness_texts[sickness_texts.length - i];
        /* change the message slightly for food poisoning */
        if ((game.u.usick_type & SICK_NONVOMITABLE) === 0)
            buf = buf.replace("illness", "sickness"); /* strsubst() */
        if (Hallucination() && buf.includes("Death's door")) { /* strstri() */
            /* youmonst: for Hallucination, mhe()'s mon argument isn't used */
            const pronounbuf = mhe(game.youmonst);
            buf += `  ${upstart(pronounbuf)} ${vtense(pronounbuf, "are")} inviting you in.`;
        }
        await urgent_pline(buf);
    }
    await exercise(A_CON, false);
}

// C ref: timeout.c levi_texts[], levitation_dialogue()
const levi_texts = [
    "You float slightly lower.",
    "You wobble unsteadily %s the %s.",
];

async function levitation_dialogue() {
    const u = game.u;
    /* -1 because the last message comes via float_down() */
    const i = Math.trunc(((up(LEVITATION).intrinsic & TIMEOUT) - 1) / 2);

    if (up(LEVITATION).extrinsic) /* ELevitation */
        return;

    if (!ACCESSIBLE(game.level.at(u.ux, u.uy).typ)
        && !(is_pool(u.ux, u.uy) || is_lava(u.ux, u.uy))) /* is_pool_or_lava() */
        return;

    if (((up(LEVITATION).intrinsic & TIMEOUT) % 2) && i > 0
        && i <= levi_texts.length) {
        const s = levi_texts[levi_texts.length - i];

        if (s.includes('%')) {
            const danger = ((is_pool(u.ux, u.uy) || is_lava(u.ux, u.uy))
                            && !Is_waterlevel(u.uz));

            await urgent_pline(s.replace("%s", danger ? "over" : "in")
                                .replace("%s", danger ? surface(u.ux, u.uy)
                                                      : "air"));
        } else
            await pline(s);
        await stop_occupation();
    }
}

// C ref: timeout.c slime_texts[], slime_dialogue()
const slime_texts = [
    "You are turning a little %s.",   /* 5 */
    "Your limbs are getting oozy.",   /* 4 */
    "Your skin begins to peel away.", /* 3 */
    "You are turning into %s.",       /* 2 */
    "You have become %s.",            /* 1 */
];

async function slime_dialogue() {
    const g = game, u = g.u;
    const t = (up(SLIMED).intrinsic & TIMEOUT), i = Math.trunc(t / 2);

    if (t === 1) {
        /* display as green slime during "You have become green slime."
           but don't worry about not being able to see self; if already
           mimicking something else at the time, implicitly be revealed */
        g.youmonst.m_ap_type = M_AP_MONSTER;
        g.youmonst.mappearance = PM_GREEN_SLIME;
        /* no message given when 't' is odd, so no automatic update of
           self; force one */
        newsym(u.ux, u.uy);
    }

    if ((t % 2) !== 0 && i >= 0 && i < slime_texts.length) {
        let buf = slime_texts[slime_texts.length - i - 1];
        if (nolimbs(g.youmonst.data) && buf.includes("limbs"))
            buf = buf.replace("limbs", "extremities"); /* strsubst() */

        if (buf.includes('%')) {
            if (i === 4) { /* "you are turning green" */
                if (!Blind()) /* [what if you're already green?] */
                    await urgent_pline(buf.replace("%s", hcolor(NH_GREEN)));
            } else {
                await urgent_pline(buf.replace("%s", an(Hallucination() ? rndmonnam(null)
                                                                      : "green slime")));
            }
        } else {
            await urgent_pline(buf);
        }
    }

    switch (i) {
    case 3: /* limbs becoming oozy */
        up(FAST).intrinsic = 0; /* lose intrinsic speed */
        if (!Popeye(SLIMED))
            await stop_occupation();
        if (g.multi > 0)
            nomul(0);
        break;
    case 2: /* skin begins to peel */
        if ((up(DEAF).intrinsic & TIMEOUT) > 0
            && (up(DEAF).intrinsic & TIMEOUT) < 5)
            set_itimeout(DEAF, 5); /* avoid Hear_again at tail end */
        break;
    case 1: /* turning into slime */
        /* if also turning to stone, stop doing that (no message) */
        if (up(STONED).intrinsic)
            await make_stoned(0, null, KILLED_BY_AN, null);
        break;
    }
    await exercise(A_DEX, false);
}

// C ref: timeout.c phaze_texts[], phaze_dialogue()
const phaze_texts = [
    "You start to feel bloated.",
    "You are feeling rather flabby.",
];

async function phaze_dialogue() {
    const H = up(PASSES_WALLS).intrinsic;
    const i = Math.trunc((H & TIMEOUT) / 2);

    if (up(PASSES_WALLS).extrinsic || (H & ~TIMEOUT))
        return;

    if (((H & TIMEOUT) % 2) && i > 0 && i <= phaze_texts.length)
        await pline(phaze_texts[phaze_texts.length - i]);
}

// C ref: timeout.c region_texts[], region_dialogue()
const region_texts = [
    "You seem to have some trouble breathing.",
    "The air here seems foul.",
];

async function region_dialogue() {
    const p = up(MAGICAL_BREATHING);
    const r = (p.intrinsic & TIMEOUT), i = Math.trunc(r / 2);

    /* might have poly'd into non-breather or moved out of gas cloud */
    p.intrinsic &= ~TIMEOUT;
    const no_need_to_breathe = Breathless();
    const in_poison_gas_cloud = region_danger();
    p.intrinsic |= r;
    if (no_need_to_breathe || !in_poison_gas_cloud)
        return;

    if ((r % 2) && i > 0 && i <= region_texts.length)
        await pline(region_texts[region_texts.length - i]);
}

// C ref: timeout.c done_timeout()
/* when a status timeout is fatal, keep the status line indicator shown
   during end of game rundown (and potential dumplog);
   timeout has already counted down to 0 by the time we get here */
async function done_timeout(how, which) {
    const intrinsic_p = game.u.uprops[which];

    intrinsic_p.intrinsic |= I_SPECIAL_TO; /* affects final disclosure */
    await done_to(how);

    /* life-saved */
    intrinsic_p.intrinsic &= ~I_SPECIAL_TO;
    game.disp_botl = true;
}

// C ref: timeout.c slimed_to_death()
async function slimed_to_death(kptr) {
    const g = game;

    /* redundant: polymon() cures sliming when polying into green slime */
    if (Upolyd_st() && g.youmonst.data === mons[PM_GREEN_SLIME]) {
        dealloc_killer_to(kptr);
        return;
    }
    /* more sure killer reason is set up */
    if (kptr && kptr.name) {
        killer_to().format = kptr.format;
        killer_to().name = kptr.name;
    } else {
        killer_to().format = NO_KILLER_PREFIX_TO;
        killer_to().name = "turned into green slime";
    }
    dealloc_killer_to(kptr);

    /*
     * Polymorph into a green slime, which might destroy some worn armor
     * (potentially affecting bones) and dismount from steed.
     * Can't be Unchanging; wouldn't have turned into slime if we were.
     * Despite lack of Unchanging, neither done() nor savelife() calls
     * rehumanize() if hero dies while polymorphed.
     * polymon() undoes the slime countdown's mimick-green-slime hack
     * but does not perform polyself()'s light source bookkeeping.
     * No longer need to manually increment uconduct.polyselfs to reflect
     * [formerly implicit] change of form; polymon() takes care of that.
     * Temporarily ungenocide if necessary.
     */
    if (emits_light_st(g.youmonst.data))
        del_light_source(LS_MONSTER_ST, monst_to_any(g.youmonst));
    const save_mvflags = g.mvitals[PM_GREEN_SLIME].mvflags;
    g.mvitals[PM_GREEN_SLIME].mvflags = save_mvflags & ~G_GENOD_HE;
    /* become a green slime; also resets youmonst.m_ap_type+.mappearance */
    await polymon_st(PM_GREEN_SLIME);
    g.mvitals[PM_GREEN_SLIME].mvflags = save_mvflags;
    await done_timeout(TURNED_SLIME_ST, SLIMED);

    /* life-saved; even so, hero still has turned into green slime;
       player may have genocided green slimes after being infected */
    if ((g.mvitals[PM_GREEN_SLIME].mvflags & G_GENOD_HE) !== 0) {
        killer_to().format = KILLED_BY_TO;
        killer_to().name = "slimicide";
        /* vary the message depending upon whether life-save was due to
           amulet or due to declining to die in explore or wizard mode */
        const slimebuf = "green slime has been genocided...";
        /* end.js savelife path records PLNMSG_OK_DONT_DIE by name */
        if (g.iflags.last_msg === 'PLNMSG_OK_DONT_DIE'
            || g.iflags.last_msg === PLNMSG_OK_DONT_DIE_ST)
            /* follows "OK, so you don't die." and arg is second sentence */
            await urgent_pline(`Yes, you do.  ${upstart(slimebuf)}`);
        else
            /* follows "The medallion crumbles to dust." */
            await urgent_pline(`Unfortunately, ${slimebuf}`);
        /* die again; no possibility of amulet this time */
        await done_to(GENOCIDED_ST); /* [should it be done_timeout(GENOCIDED, SLIMED)?] */
        /* could be life-saved again (only in explore or wizard mode)
           but green slimes are gone; just stay in current form */
    }
}

// C ref: timeout.c nh_timeout()
export async function nh_timeout() {
    const g = game;
    const u = g.u;
    const flags = g.flags;
    const P = u.uprops;
    let baseluck = (flags.moonphase === FULL_MOON) ? 1 : 0;

    if (flags.friday13)
        baseluck -= 1;

    if (g.quest_status.killed_leader)
        baseluck -= 4;

    if (Role_if(PM_ARCHEOLOGIST) && g.uarmh && g.uarmh.otyp === FEDORA)
        baseluck += 1;

    if (u.uluck !== baseluck
        && g.moves % ((u.uhave.amulet || u.ugangr) ? 300 : 600) === 0) {
        /* Cursed luckstones stop bad luck from timing out; blessed luckstones
         * stop good luck from timing out; normal luckstones stop both;
         * neither is stopped if you don't have a luckstone.
         * Luck is based at 0 usually, +1 if a full moon and -1 on Friday 13th
         */
        const time_luck = stone_luck(false);
        const nostone = !carrying(LUCKSTONE) && !stone_luck(true);

        if (u.uluck > baseluck && (nostone || time_luck < 0))
            u.uluck--;
        else if (u.uluck < baseluck && (nostone || time_luck > 0))
            u.uluck++;
    }
    if (u.uinvulnerable)
        return; /* things past this point could kill you */
    if (P[STONED].intrinsic) /* Stoned */
        await stoned_dialogue();
    if (P[SLIMED].intrinsic) /* Slimed */
        await slime_dialogue();
    if (P[VOMITING].intrinsic) /* Vomiting */
        await vomiting_dialogue();
    if (P[STRANGLED].intrinsic) /* Strangled */
        await choke_dialogue();
    if (P[SICK].intrinsic) /* Sick */
        await sickness_dialogue();
    if (P[LEVITATION].intrinsic & TIMEOUT)
        await levitation_dialogue();
    if (P[PASSES_WALLS].intrinsic & TIMEOUT)
        await phaze_dialogue();
    if (P[MAGICAL_BREATHING].intrinsic & TIMEOUT)
        await region_dialogue();
    if (P[SLEEPY].intrinsic & TIMEOUT)
        await sleep_dialogue();
    if (u.mtimedone && !--u.mtimedone) {
        if (P[UNCHANGING].intrinsic || P[UNCHANGING].extrinsic) /* Unchanging */
            u.mtimedone = rnd(100 * game.youmonst.data.mlevel + 1);
        else if (is_were(game.youmonst.data))
            await you_unwere(false); /* if polycontrl, asks whether to rehumanize */
        else
            await rehumanize();
    }
    if (u.ucreamed)
        u.ucreamed--;

    /* Dissipate spell-based protection. */
    if (u.usptime) {
        if (--u.usptime === 0 && u.uspellprot) {
            u.usptime = u.uspmtime;
            u.uspellprot--;
            find_ac();
            if (!Blind())
                await Norep(`The ${hcolor("golden")} haze around you ${u.uspellprot ? "becomes less dense" : "disappears"}.`);
        }
    }

    if (u.ugallop) {
        if (--u.ugallop === 0 && u.usteed)
            await pline("Your steed stops galloping."); /* Monnam() isn't ported yet */
    }

    for (let idx = 0; idx <= LAST_PROP; idx++) {
        const upp = P[idx];
        if ((upp.intrinsic & TIMEOUT) && !(--upp.intrinsic & TIMEOUT)) {
            /* find_delayed_killer(): not ported yet */
            switch (idx) {
            case FAST: {
                const HFast = P[FAST].intrinsic, EFast = P[FAST].extrinsic;
                const Very_fast = ((HFast & ~INTRINSIC) || EFast);
                if (!Very_fast)
                    await You_feel_he(`yourself slow down${
                        (HFast || EFast) ? " a bit" : ""}.`);
                break;
            }
            case CONFUSION:
                /* So make_confused works properly */
                set_itimeout(CONFUSION, 1);
                await make_confused(0, true);
                if (!Confusion())
                    await stop_occupation();
                break;
            case STUNNED:
                set_itimeout(STUNNED, 1);
                await make_stunned(0, true);
                if (!Stunned())
                    await stop_occupation();
                break;
            case BLINDED: {
                const was_blind = Blind();

                set_itimeout(BLINDED, 1);
                await make_blinded(0, true);
                if (was_blind && !Blind())
                    await stop_occupation();
                break;
            }
            case DEAF:
                set_itimeout(DEAF, 1);
                await make_deaf(0, true);
                g.disp_botl = true;
                if (!(Deaf() || u.uroleplay?.deaf))
                    await stop_occupation();
                break;
            case INVIS: {
                newsym(u.ux, u.uy);
                if (!Invis() && !P[INVIS].blocked && !Blind()) {
                    await pline(!See_invisible()
                                ? "You are no longer invisible."
                                : "You can no longer see through yourself.");
                    await stop_occupation();
                }
                break;
            }
            case SEE_INVIS:
                set_mimic_blocking(); /* do special mimic handling */
                see_monsters();       /* make invis mons appear */
                newsym(u.ux, u.uy);   /* make self appear */
                await stop_occupation();
                break;
            case HALLUC:
                set_itimeout(HALLUC, 1);
                await make_hallucinated(0, true, 0);
                if (!(P[HALLUC].intrinsic && !Halluc_resistance()))
                    await stop_occupation();
                break;
            case FIRE_RES:
                /* timed fire resistance and timed water walking combine
                   as a way to survive lava after multiple life-saving
                   attempts fail to relocate hero; skip timeout message
                   if hero has acquired fire resistance in the meantime */
                if (!Fire_resistance())
                    await pline("Your temporary ability to survive burning has ended.");
                break;
            case WWALKING:
                /* [see fire resistance] */
                if (!(HWwalking() || EWwalking()))
                    await pline("Your temporary ability to walk on liquid has ended.");
                break;
            case ACID_RES:
                if (!Acid_resistance()) {
                    if (eating_dangerous_corpse(ACID_RES)) {
                        /* extend temporary acid resistance if in midst
                           of eating an acidic corpse; this will repeat
                           until eating is finished or interrupted */
                        set_itimeout(ACID_RES, 1);
                        break;
                    }
                    if (!Unaware())
                        await You("no longer feel safe from acid.");
                }
                break;
            case STONE_RES:
                if (!Stone_resistance()) {
                    if (eating_dangerous_corpse(STONE_RES)) {
                        /* extend temporary stoning resistance if in midst
                           of eating a stoning corpse; this will repeat
                           until eating is finished or interrupted */
                        set_itimeout(STONE_RES, 1);
                        break;
                    }
                    if (!Unaware())
                        await You("no longer feel secure from petrification.");
                    /* no-op if not wielding a cockatrice corpse;
                       uswapwep case is always a no-op because two-weapon
                       combat is only possible with two one-handed weapons
                       or weapon tools, not corpses */
                    wielding_corpse(game.uwep, null, false);
                    wielding_corpse(game.uswapwep, null, false);
                }
                break;
            case DISPLACED:
                if (!Displaced()) /* give a message */
                    await toggle_displacement(null, 0, false);
                break;
            case WARN_OF_MON:
                /* timed Warn_of_mon is via #wizintrinsic only */
                if (!Warn_of_mon()) {
                    const wt = game.context.warntype = game.context.warntype || {};
                    const wptr = wt.species || null;

                    wt.species = null;
                    wt.speciesidx = NON_PM_HE;
                    if (wptr)
                        await You(`are no longer warned about ${makeplural(wptr.pmnames[NEUTRAL])}.`);
                }
                break;
            case DETECT_MONSTERS:
                see_monsters();
                break;
            case PROT_FROM_SHAPE_CHANGERS:
                /* timed Protection_from_shape_changers is via
                   #wizintrinsic only */
                if (!Protection_from_shape_changers())
                    restartcham();
                break;
            case GLIB:
                make_glib(0); /* might update persistent inventory */
                break;
            case FLYING:
                /* timed Flying is via #wizintrinsic only */
                break;
            case WOUNDED_LEGS:
                await heal_legs(0);
                await stop_occupation();
                break;
            case STONED: {
                const kptr = find_delayed_killer_to(idx);
                if (kptr && kptr.name) {
                    killer_to().format = kptr.format;
                    killer_to().name = kptr.name;
                } else {
                    killer_to().format = NO_KILLER_PREFIX_TO;
                    killer_to().name = "killed by petrification";
                }
                dealloc_killer_to(kptr);
                /* (unlike sliming, you aren't changing form here) */
                await done_timeout(STONING_TO, STONED);
                break;
            }
            case SLIMED:
                await slimed_to_death(find_delayed_killer_to(idx));
                break;
            case VOMITING:
                await make_vomiting(0, true);
                break;
            case STRANGLED:
                killer_to().format = KILLED_BY_TO;
                killer_to().name = (u.uburied) ? "suffocation" : "strangulation";
                await done_timeout(DIED_TO, STRANGLED);
                /* must be declining to die in explore|wizard mode;
                   treat like being cured of strangulation by prayer */
                if (game.uamul && game.uamul.otyp === AMULET_OF_STRANGULATION_TO) {
                    await pline("Your amulet vanishes!");
                    useup_to(game.uamul);
                }
                break;
            case SLEEPY:
                if (unconscious()
                    || P[SLEEP_RES].intrinsic || P[SLEEP_RES].extrinsic) {
                    incr_itimeout(SLEEPY, rnd(100));
                } else if (P[SLEEPY].intrinsic || P[SLEEPY].extrinsic) {
                    await You("fall asleep.");
                    const sleeptime = rnd(20);
                    await fall_asleep(-sleeptime, true);
                    incr_itimeout(SLEEPY, sleeptime + rnd(100));
                }
                break;
            case LEVITATION:
                /* timed Levitation is ordinary, timed Flying is via
                   #wizintrinsic only; still, we want to avoid float_down()
                   reporting "you have stopped levitating and are now flying"
                   when both are timing out together; if that is about to
                   happen, end Flying early to skip feedback about it;
                   assumes Levitation is handled before Flying */
                if ((P[FLYING].intrinsic & TIMEOUT) === 1)
                    set_itimeout(FLYING, 0); /* bypass 'case FLYING' */
                await float_down(I_SPECIAL_TO | TIMEOUT, 0);
                break;
            case PASSES_WALLS:
            case MAGICAL_BREATHING:
                /* stuck_in_wall(), region_danger() feedback */
                throw new Error(`nh_timeout(): timeout of property ${idx} not ported yet`);
            case SICK: {
                const kptr = find_delayed_killer_to(idx);
                let m_idx;
                /* hero might be able to bounce back from food poisoning,
                   but not other forms of illness */
                if ((u.usick_type & SICK_NONVOMITABLE_TO) === 0
                    && rn2(100) < ACURR_to(A_CON_TO)) {
                    await pline("You have recovered from your illness.");
                    await make_sick_to(0, null, false, SICK_ALL_TO);
                    await exercise(A_CON_TO, false);
                    await adjattrib_to(A_CON_TO, -1, 1);
                    break;
                }
                await urgent_pline_to("You die from your illness.");
                if (kptr && kptr.name) {
                    killer_to().format = kptr.format;
                    killer_to().name = kptr.name;
                } else {
                    killer_to().format = KILLED_BY_AN_TO;
                    killer_to().name = ""; /* take the default */
                }
                dealloc_killer_to(kptr);

                if ((m_idx = name_to_mon_to(killer_to().name, null)) >= LOW_PM_TO) {
                    if ((mons_to[m_idx].mflags2 & M2_PNAME_TO) !== 0) { /* type_is_pname() */
                        killer_to().format = KILLED_BY_TO;
                    } else if (mons_to[m_idx].geno & G_UNIQ_TO) {
                        killer_to().name = the_to(killer_to().name);
                        killer_to().format = KILLED_BY_TO;
                    }
                }
                await done_timeout(POISONING_TO, SICK);
                u.usick_type = 0;
                break;
            }
            case FUMBLING:
                /* call this only when a move took place.  */
                /* otherwise handle fumbling msgs locally. */
                if (u.umoved && !(prop_on(P[LEVITATION]) && !P[LEVITATION].blocked)
                    && !((prop_on(P[FLYING])
                          || (u.usteed && is_flyer(u.usteed.data)))
                         && !P[FLYING].blocked)) {
                    await slip_or_trip();
                    nomul(-2);
                    g.multi_reason = "fumbling";
                    g.nomovemsg = "";
                    /* The more you are carrying the more likely you
                     * are to make noise when you fumble.  Adjustments
                     * to this number must be thoroughly play tested.
                     */
                    if ((inv_weight() > (WT_NOISY_INV * -1))) {
                        if (!(prop_on(P[DEAF]) || u.uroleplay?.deaf)) /* !Deaf */
                            await You("make a lot of noise!");
                        await wake_nearby(false);
                    }
                }
                /* from outside means slippery ice; don't reset
                   counter if that's the only fumble reason */
                upp.intrinsic &= ~FROMOUTSIDE;
                if (prop_on(upp)) /* Fumbling */
                    incr_itimeout(FUMBLING, rnd(20));

                if (g.iflags.defer_decor) {
                    /* 'mention_decor' was deferred for message sequencing
                       reasons; catch up now */
                    await deferred_decor(false);
                }
                break;
            default:
                /* the remaining properties have no case in C */
                break;
            }
        }
    }

    await run_timers();
}

/* C ref: youprop.h property test: intrinsic or extrinsic */
function prop_on(upp) { return !!(upp.intrinsic || upp.extrinsic); }

// C ref: timeout.c slip_or_trip()
/* give a fumble message */
async function slip_or_trip() {
    const u = game.u;
    let otmp = vobj_at(u.ux, u.uy), otmp2;
    let what;
    const on_foot = !u.usteed;
    const P = u.uprops;
    /* Hallucination: HHallucination && !Halluc_resistance */
    const Hallu = !!(P[HALLUC].intrinsic && !prop_on(P[HALLUC_RES]));

    if (otmp && on_foot && !u.uinwater && is_pool(u.ux, u.uy))
        otmp = null;

    if (otmp && on_foot) { /* trip over something in particular */
        /*
          If there is only one item, it will have just been named
          during the move, so refer to it by pronoun; otherwise,
          if the top item has been or can be seen, refer to it by
          name; if not, look for rocks to trip over; trip over
          anonymous "something" if there aren't any rocks.
        */
        /* Blind: (HBlinded || EBlinded) && !BBlinded */
        const Blnd = !!(prop_on(P[BLINDED]) && !P[BLINDED].blocked);
        what = (game.iflags.last_msg === 'PLNMSG_ONE_ITEM_HERE')
                ? ((otmp.quan === 1) ? "it"
                      : Hallu ? "they" : "them")
                : (otmp.dknown || !Blnd)
                      ? doname(otmp)
                      : ((otmp2 = sobj_at_to(ROCK, u.ux, u.uy)) == null
                             ? "something"
                             : (otmp2.quan === 1 ? "a rock" : "some rocks"));
        if (Hallu) {
            what = highc(what[0]) + what.slice(1); /* buf[0] = highc(buf[0]) */
            await pline(`Egads!  ${what} bite${
                (!otmp || otmp.quan === 1) ? "s" : ""} your ${body_part(FOOT)}!`);
        } else {
            await You(`trip over ${what}.`);
        }
        if (!game.uarmf && otmp.otyp === CORPSE
            && (otmp.corpsenm === PM_COCKATRICE
                || otmp.corpsenm === PM_CHICKATRICE) /* touch_petrifies() */
            && !prop_on(P[STONE_RES])) {
            killer_to().name = `tripping over ${
                an(mons[otmp.corpsenm].pmnames[NEUTRAL])} corpse`;
            await instapetrify(killer_to().name);
        }
    } else if ((P[FUMBLING].intrinsic & FROMOUTSIDE)
               || (is_ice(u.ux, u.uy) && !rn2(3))) {
        /* is fumbling from ice alone? */
        const ice_only = !(P[FUMBLING].extrinsic
                           || (P[FUMBLING].intrinsic & ~FROMOUTSIDE));
        let saddle;

        await pline(`${u.usteed ? upstart(x_monnam_to(u.usteed, ARTICLE_THE_TO, null,
                                                      SUPPRESS_SADDLE_TO, false))
                                : "You"} ${
                  /* "steed": arbitrary value that will use third person verb
                     regardless of what u.usteed might be named, as opposed to
                     "you" (second person, which won't have final 's' added) */
                  vtense(u.usteed ? "steed" : "you", rn2(2) ? "slip" : "slide")} ${
                  /* sometimes slipping due to ice occurs during turn that hero
                     has just moved off the ice; phrase things differently then */
                  is_ice(u.ux, u.uy) ? "on" : "off"} the ice.`);
        /* fumbling outside of ice while mounted always causes the hero to
           fall from the saddle (unless it is cursed), so to avoid a
           counterintuitive effect where ice makes riding _less_ hazardous,
           unconditionally dismount if fumbling is from a non-ice source */
        if (!on_foot
            && ((saddle = which_armor(u.usteed, W_SADDLE)) == null
                || !saddle.cursed)
            && (!ice_only || !rn2(3))) {
            await You("lose your balance.");
            await dismount_steed(DISMOUNT_FELL);
        } else if (!rn2(10 + ACURR_to(A_DEX))) {
            /* Maybe slip in a random direction.  This takes place after
               the hero has already changed location.  If the hero is
               in grid bug form, only allow forward hurtle, otherwise a
               90 degree orthogonal one after the step would make the
               combined move appear to be a single diagonal step. */
            if (!NODIAG_to(u.umonnum))
                confdir_to(true); /* sets u.dx and u.dy */
            /* Only hurtle if the random direction won't move hero back
               to same spot where this move started. */
            if (u.ux + u.dx !== u.ux0 || u.uy + u.dy !== u.uy0)
                await hurtle_to(u.dx, u.dy, 1, false);
        }
    } else {
        if (on_foot) {
            switch (rn2(4)) {
            case 1:
                await You(`trip over your own ${
                    Hallu ? "elbow" : makeplural(body_part(FOOT))}.`);
                break;
            case 2:
                await You(`slip ${
                    Hallu ? "on a banana peel" : "and nearly fall"}.`);
                break;
            case 3:
                await You("flounder.");
                break;
            default:
                await You("stumble.");
                break;
            }

        /* mounted; saddle should never end up being Null here;
           don't fall off when it happens to be cursed */
        } else {
            const saddle = which_armor(u.usteed, W_SADDLE);
            if (!saddle || !saddle.cursed) {
                switch (rn2(4)) {
                case 1:
                    await Your(`${makeplural(body_part(FOOT))} slip out of the stirrups.`);
                    break;
                case 2:
                    await You("let go of the reins.");
                    break;
                case 3:
                    await You("bang into the saddle-horn.");
                    break;
                default:
                    await You("slide to one side of the saddle.");
                    break;
                }
                await dismount_steed(DISMOUNT_FELL);
            }
        }
    }
}

// C ref: timeout.c fall_asleep()
export async function fall_asleep(how_long, wakeup_msg) {
    await stop_occupation();
    nomul(how_long);
    game.multi_reason = "sleeping";
    /* (#if 0 in C: the Deaf/Hear_again handling is disabled) */
    /* early wakeup from combat won't be possible until next monster turn */
    game.u.usleep = game.moves;
    game.nomovemsg = wakeup_msg ? "You wake up." : "You can move again.";
}

// C ref: timeout.c attach_egg_hatch_timeout()
/* Attach an egg hatch timeout to the given egg.
 *      when = Time to hatch, usually only passed if re-creating an
 *             existing hatch timer. Pass 0L for random hatch time.
 */
export function attach_egg_hatch_timeout(egg, when) {
    let i;

    /* stop previous timer, if any */
    stop_timer(HATCH_EGG, obj_to_any(egg));

    /*
     * Decide if and when to hatch the egg.  The old hatch_it() code tried
     * once a turn from age 151 to 200 (inclusive), hatching if it rolled
     * a number x, 1<=x<=age, where x>150.  This yields a chance of
     * hatching > 99.9993%.  Mimic that here.
     */
    if (!when) {
        for (i = (MAX_EGG_HATCH_TIME - 50) + 1; i <= MAX_EGG_HATCH_TIME; i++)
            if (rnd(i) > 150) {
                /* egg will hatch */
                when = i;
                break;
            }
    }
    if (when) {
        start_timer(when, TIMER_OBJECT, HATCH_EGG, obj_to_any(egg));
    }
}

// C ref: timeout.c kill_egg()
/* prevent an egg from ever hatching */
export function kill_egg(egg) {
    /* stop previous timer, if any */
    stop_timer(HATCH_EGG, obj_to_any(egg));
}

// C ref: timeout.c attach_fig_transform_timeout()
/* Attach a fig_transform timeout to the given figurine. */
export function attach_fig_transform_timeout(figurine) {
    let i;

    /* stop previous timer, if any */
    stop_timer(FIG_TRANSFORM, obj_to_any(figurine));

    /*
     * Decide when to transform the figurine.
     */
    i = rnd(9000) + 200;
    /* figurine will transform */
    start_timer(i, TIMER_OBJECT, FIG_TRANSFORM, obj_to_any(figurine));
}

/* -------------------------------------------------------------------------
 *
 * Generic Timeout Functions.
 *
 * C ref: timeout.c start_timer() ... relink_timers().  The queue is C's:
 * one global list (game.timer_base) of timer_element
 * { next, timeout, tid, kind, func_index, arg, needs_fixup }, ordered
 * "sooner" to "later".  'arg' is C's anything union: { a_obj } for an
 * object timer, { a_long } for a level (spot) timer.
 */

// C ref: obj.h obj_to_any(), long_to_any()
export function obj_to_any(obj) { return { a_obj: obj }; }
// C ref: hack.c monst_to_any()
export function monst_to_any(mtmp) { return { a_monst: mtmp }; }
export function long_to_any(lng) { return { a_long: lng }; }
/* C compares the union's a_void member */
function a_void(arg) { return (arg.a_obj !== undefined) ? arg.a_obj : arg.a_long; }

/* C ref: timeout.c timeout_funcs[] -- the timeout functions live in their
   C files; run_timers() calls them through this */
async function timeout_func(func_index, arg, timeout) {
    switch (func_index) {
    case ROT_ORGANIC: return rot_organic(arg, timeout);
    case ROT_CORPSE: return rot_corpse(arg, timeout);
    case REVIVE_MON: return revive_mon(arg, timeout);
    case ZOMBIFY_MON: return zombify_mon(arg, timeout);
    case BURN_OBJECT: return burn_object(arg, timeout);
    case HATCH_EGG: return hatch_egg(arg, timeout);
    case FIG_TRANSFORM: return fig_transform(arg, timeout);
    case SHRINK_GLOB: return shrink_glob(arg, timeout);
    case MELT_ICE_AWAY: return melt_ice_away(arg, timeout);
    default: throw new Error(`run_timers: timeout function ${func_index}`);
    }
}

/* C ref: timeout.c timeout_funcs[].cleanup -- only burn_object has one */
function timeout_cleanup(func_index) {
    return (func_index === BURN_OBJECT) ? cleanup_burn : null;
}

const timeout_func_names = [
    "rot_organic", "rot_corpse", "revive_mon", "zombify_mon", "burn_object",
    "hatch_egg", "fig_transform", "shrink_glob", "melt_ice_away",
];

// C ref: timeout.c run_timers()
/*
 * Pick off timeout elements from the global queue and call their functions.
 * Do this until their time is less than or equal to the move count.
 */
export async function run_timers() {
    const g = game;
    let curr;

    /*
     * Always use the first element.  Elements may be added or deleted at
     * any time.  The list is ordered; we are done when the first element
     * is in the future.
     */
    while (g.timer_base && g.timer_base.timeout <= g.moves) {
        curr = g.timer_base;
        g.timer_base = curr.next;

        if (curr.kind === TIMER_OBJECT)
            (curr.arg.a_obj).timed--;
        await timeout_func(curr.func_index, curr.arg, curr.timeout);
        curr.next = null; /* memset(curr, 0) + free(curr) */
    }
}

// C ref: timeout.c start_timer()
/*
 * Start a timer.  Return TRUE if successful.
 */
export function start_timer(when, kind, func_index, arg) {
    const g = game;
    let dup;

    if (kind <= TIMER_NONE || kind >= NUM_TIMER_KINDS
        || func_index < 0 || func_index >= NUM_TIME_FUNCS)
        throw new Error(`start_timer (${kind}: ${func_index})`); /* panic */

    /* fail if <arg> already has a <func_index> timer running */
    for (dup = g.timer_base; dup; dup = dup.next)
        if (dup.kind === kind
            && dup.func_index === func_index
            && a_void(dup.arg) === a_void(arg))
            break;
    if (dup) {
        /* impossible("Attempted to start duplicate %s, aborted.", idbuf) */
        throw new Error(`impossible: Attempted to start duplicate ${
            timeout_func_names[func_index]} timer, aborted.`);
    }

    if (g.timer_id === undefined || g.timer_id === null)
        g.timer_id = 1; /* decl.c: svt.timer_id starts at 1 */
    const gnu = {
        next: null,
        timeout: g.moves + when,
        tid: g.timer_id++,
        kind,
        func_index,
        arg: { ...arg },
        needs_fixup: 0,
    };
    insert_timer(gnu);

    if (kind === TIMER_OBJECT) /* increment object's timed count */
        arg.a_obj.timed = (arg.a_obj.timed || 0) + 1;

    return true;
}

// C ref: timeout.c stop_timer()
/*
 * Remove the timer from the current list and free it up.  Return the time
 * remaining until it would have gone off, 0 if not found.
 */
export function stop_timer(func_index, arg) {
    let cleanup_func;
    let timeout;

    const doomed = remove_timer(func_index, arg);

    if (doomed) {
        timeout = doomed.timeout;
        if (doomed.kind === TIMER_OBJECT)
            arg.a_obj.timed--;
        if ((cleanup_func = timeout_cleanup(doomed.func_index)) !== null)
            cleanup_func(arg, timeout);
        doomed.next = null;
        return (timeout - game.moves);
    }
    return 0;
}

// C ref: timeout.c peek_timer()
/*
 * Find the timeout of specified timer; return 0 if none.
 */
export function peek_timer(type, arg) {
    for (let curr = game.timer_base; curr; curr = curr.next) {
        if (curr.func_index === type && a_void(curr.arg) === a_void(arg))
            return curr.timeout;
    }
    return 0;
}

// C ref: timeout.c obj_move_timers()
/*
 * Move all object timers from src to dest, leaving src untimed.
 */
export function obj_move_timers(src, dest) {
    let count = 0;

    for (let curr = game.timer_base; curr; curr = curr.next)
        if (curr.kind === TIMER_OBJECT && curr.arg.a_obj === src) {
            curr.arg.a_obj = dest;
            dest.timed = (dest.timed || 0) + 1;
            count++;
        }
    if (count !== (src.timed || 0))
        throw new Error('obj_move_timers'); /* panic */
    src.timed = 0;
}

// C ref: timeout.c obj_split_timers()
/*
 * Find all object timers and duplicate them for the new object "dest".
 */
export function obj_split_timers(src, dest) {
    let curr, next_timer = null;

    for (curr = game.timer_base; curr; curr = next_timer) {
        next_timer = curr.next; /* things may be inserted */
        if (curr.kind === TIMER_OBJECT && curr.arg.a_obj === src) {
            start_timer(curr.timeout - game.moves, TIMER_OBJECT,
                        curr.func_index, obj_to_any(dest));
        }
    }
}

// C ref: timeout.c obj_stop_timers()
/*
 * Stop all timers attached to this object.  We can get away with this because
 * all object pointers are unique.
 */
export function obj_stop_timers(obj) {
    const g = game;
    let cleanup_func;
    let curr, prev, next_timer = null;

    for (prev = null, curr = g.timer_base; curr; curr = next_timer) {
        next_timer = curr.next;
        if (curr.kind === TIMER_OBJECT && curr.arg.a_obj === obj) {
            if (prev)
                prev.next = curr.next;
            else
                g.timer_base = curr.next;
            if ((cleanup_func = timeout_cleanup(curr.func_index)) !== null)
                cleanup_func(curr.arg, curr.timeout);
            curr.next = null;
        } else {
            prev = curr;
        }
    }
    obj.timed = 0;
}

// C ref: timeout.c obj_has_timer()
/*
 * Check whether object has a timer of type timer_type.
 */
export function obj_has_timer(object, timer_type) {
    const timeout = peek_timer(timer_type, obj_to_any(object));

    return (timeout !== 0);
}

// C ref: timeout.c spot_stop_timers()
/*
 * Stop all timers of index func_index at this spot.
 *
 */
export function spot_stop_timers(x, y, func_index) {
    const g = game;
    let cleanup_func;
    let curr, prev, next_timer = null;
    const where = ((x << 16) | y);

    for (prev = null, curr = g.timer_base; curr; curr = next_timer) {
        next_timer = curr.next;
        if (curr.kind === TIMER_LEVEL && curr.func_index === func_index
            && curr.arg.a_long === where) {
            if (prev)
                prev.next = curr.next;
            else
                g.timer_base = curr.next;
            if ((cleanup_func = timeout_cleanup(curr.func_index)) !== null)
                cleanup_func(curr.arg, curr.timeout);
            curr.next = null;
        } else {
            prev = curr;
        }
    }
}

// C ref: timeout.c spot_time_expires()
/*
 * When is the spot timer of type func_index going to expire?
 * Returns 0L if no such timer.
 */
export function spot_time_expires(x, y, func_index) {
    const where = ((x << 16) | y);

    for (let curr = game.timer_base; curr; curr = curr.next) {
        if (curr.kind === TIMER_LEVEL && curr.func_index === func_index
            && curr.arg.a_long === where)
            return curr.timeout;
    }
    return 0;
}

// C ref: timeout.c spot_time_left()
export function spot_time_left(x, y, func_index) {
    const expires = spot_time_expires(x, y, func_index);
    return (expires > 0) ? expires - game.moves : 0;
}

// C ref: timeout.c insert_timer()
/* Insert timer into the global queue */
function insert_timer(gnu) {
    const g = game;
    let curr, prev;

    for (prev = null, curr = g.timer_base; curr; prev = curr, curr = curr.next)
        if (curr.timeout >= gnu.timeout)
            break;

    gnu.next = curr;
    if (prev)
        prev.next = gnu;
    else
        g.timer_base = gnu;
}

// C ref: timeout.c remove_timer()
function remove_timer(func_index, arg) {
    const g = game;
    let prev, curr;

    for (prev = null, curr = g.timer_base; curr; prev = curr, curr = curr.next)
        if (curr.func_index === func_index && a_void(curr.arg) === a_void(arg))
            break;

    if (curr) {
        if (prev)
            prev.next = curr.next;
        else
            g.timer_base = curr.next;
    }
    return curr;
}

// C ref: timeout.c write_timer()
/* the record holds the element without its 'next' link; an object in
   'arg' is written as its o_id and re-linked after restoring (Sfo()'s id
   links stand for C's needs_fixup + relink_timers()) */
function write_timer(nhfp, timer) {
    switch (timer.kind) {
    case TIMER_GLOBAL:
    case TIMER_LEVEL:
    case TIMER_OBJECT:
        Sfo(nhfp, { timeout: timer.timeout, tid: timer.tid, kind: timer.kind,
                    func_index: timer.func_index, arg: { ...timer.arg },
                    needs_fixup: (timer.kind === TIMER_OBJECT) ? 1 : 0 },
            "timer");
        break;
    case TIMER_MONSTER:
        throw new Error('write_timer(): monster timers not ported yet');
    default:
        throw new Error('write_timer'); /* panic */
    }
}

// C ref: timeout.c obj_is_local()
/*
 * Return TRUE if the object will stay on the level when the level is
 * saved.
 */
export function obj_is_local(obj) {
    switch (obj.where) {
    case 'OBJ_INVENT':
    case 'OBJ_MIGRATING':
        return false;
    case 'OBJ_FLOOR':
    case 'OBJ_BURIED':
        return true;
    case 'OBJ_CONTAINED':
        return obj_is_local(obj.ocontainer);
    case 'OBJ_MINVENT':
        return mon_is_local(obj.ocarry);
    }
    throw new Error(`obj_is_local (${obj.where})`); /* panic */
}

// C ref: timeout.c mon_is_local()
/*
 * Return TRUE if the given monster will stay on the level when the
 * level is saved.
 */
export function mon_is_local(mon) {
    let curr;

    for (curr = game.migrating_mons; curr; curr = curr.nmon)
        if (curr === mon)
            return false;
    /* `gm.mydogs' is used during level changes, never saved and restored */
    for (curr = game.mydogs; curr; curr = curr.nmon)
        if (curr === mon)
            return false;
    return true;
}

// C ref: timeout.c timer_is_local()
/*
 * Return TRUE if the timer is attached to something that will stay on the
 * level when the level is saved.
 */
function timer_is_local(timer) {
    switch (timer.kind) {
    case TIMER_LEVEL:
        return true;
    case TIMER_GLOBAL:
        return false;
    case TIMER_OBJECT:
        return obj_is_local(timer.arg.a_obj);
    case TIMER_MONSTER:
        return mon_is_local(timer.arg.a_monst);
    }
    throw new Error('timer_is_local'); /* panic */
}

// C ref: timeout.c maybe_write_timer()
/*
 * Part of the save routine.  Count up the number of timers that would
 * be written.  If write_it is true, actually write the timer.
 */
function maybe_write_timer(nhfp, range, write_it) {
    let count = 0;

    for (let curr = game.timer_base; curr; curr = curr.next) {
        if (range === RANGE_GLOBAL) {
            /* global timers */

            if (!timer_is_local(curr)) {
                count++;
                if (write_it) write_timer(nhfp, curr);
            }
        } else {
            /* local timers */

            if (timer_is_local(curr)) {
                count++;
                if (write_it) write_timer(nhfp, curr);
            }
        }
    }

    return count;
}

// C ref: timeout.c save_timers()
/*
 * Save part of the timer list.  The parameter 'range' specifies either
 * global or level timers to save.  The timer ID is saved with the global
 * timers.
 *
 * Global range:
 *      + timeouts that follow the hero (global)
 *      + timeouts that follow obj & monst that are migrating
 *
 * Level range:
 *      + timeouts that are level-specific (e.g. storms)
 *      + timeouts that stay with the level (obj & monst)
 */
export function save_timers(nhfp, range) {
    const g = game;
    let curr, prev, next_timer = null;
    let count;

    if (nhfp.mode & (COUNTING | WRITING)) { /* update_file(nhfp) */
        if (range === RANGE_GLOBAL) {
            Sfo(nhfp, g.timer_id ?? 1, "timer-timer_id");
        }
        count = maybe_write_timer(nhfp, range, false);
        Sfo(nhfp, count, "timer-timer_count");
        maybe_write_timer(nhfp, range, true);
    }

    if (nhfp.mode & FREEING) { /* release_data(nhfp) */
        for (prev = null, curr = g.timer_base; curr; curr = next_timer) {
            next_timer = curr.next; /* in case curr is removed */

            if (!(!!(range === RANGE_LEVEL) !== !!timer_is_local(curr))) {
                if (prev)
                    prev.next = curr.next;
                else
                    g.timer_base = curr.next;
                curr.next = null;
                /* prev stays the same */
            } else {
                prev = curr;
            }
        }
    }
}

// C ref: timeout.c restore_timers()
/*
 * Pull in the structures from disk, but don't recalculate the object and
 * monster pointers.
 */
export function restore_timers(nhfp, range, adjust) {
    let count = 0;
    let curr;
    const ghostly = (nhfp.ftype === NHF_BONESFILE); /* from a ghost level */

    if (range === RANGE_GLOBAL) {
        game.timer_id = Sfi(nhfp, "timer-timer_id");
    }

    /* restore elements */
    count = Sfi(nhfp, "timer-timer_count");
    while (count-- > 0) {
        curr = Sfi(nhfp, "timer");
        curr.next = null;
        if (ghostly)
            curr.timeout += adjust;
        insert_timer(curr);
    }
}

// C ref: timeout.c relink_timers()
/* reset all timers that are marked for resetting; the object links
   themselves are resolved by restore.js resolve_saved_ids(), which
   dorecover() runs for the game state's links only after getlev(), so a
   link still unresolved here is fixed up by dorecover()'s own call */
export function relink_timers(ghostly) {
    for (let curr = game.timer_base; curr; curr = curr.next) {
        if (curr.needs_fixup) {
            if (curr.kind === TIMER_OBJECT) {
                if (!curr.arg.a_obj)
                    continue; /* not resolved yet */
                curr.needs_fixup = 0;
            } else if (curr.kind === TIMER_MONSTER) {
                throw new Error('relink_timers: no monster timer implemented');
            } else
                throw new Error('relink_timers 2');
        }
    }
}

// C ref: timeout.c hatch_egg()
/* timer callback routine: hatch the given egg */
async function hatch_egg(arg, timeout) {
    const g = game;
    const flags = g.flags;
    let egg;
    let mon, mon2;
    const cc = { x: 0, y: 0 };
    let x = 0, y = 0;
    let yours, silent, knows_egg = false;
    let cansee_hatchspot = false;
    let i, mnum, hatchcount = 0;
    const carried = (o) => o.where === 'OBJ_INVENT';

    egg = arg.a_obj;
    /* sterilized while waiting */
    if (egg.corpsenm === NON_PM_HE)
        return;

    mon = mon2 = null;
    mnum = big_to_little_he(egg.corpsenm);
    /* The identity of one's father is learned, not innate */
    yours = !!(egg.spe || (!flags.female && carried(egg) && !rn2(2)));
    silent = (timeout !== g.moves); /* hatched while away */

    /* only can hatch when in INVENT, FLOOR, MINVENT;
       get_obj_location() will fail for MIGRATING, also for CONTAINED
       and BURIED when the flags for those aren't included in the call */
    const loc = get_obj_location(egg, 0);
    if (loc) {
        [x, y] = loc;
        hatchcount = rnd(egg.quan);
        cansee_hatchspot = cansee_to(x, y) && !silent;
        if (!(mons[mnum].geno & G_UNIQ_TO)
            && !(g.mvitals[mnum].mvflags & (G_GENOD_HE | G_EXTINCT_HE))) {
            for (i = hatchcount; i > 0; i--) {
                if (!enexto_he(cc, x, y, mons[mnum])
                    || !(mon = makemon_he(mons[mnum], cc.x, cc.y,
                                          NO_MINVENT_HE | MM_NOMSG_HE)))
                    break;
                /* tame if your own egg hatches while you're on the
                   same dungeon level, or any dragon egg which hatches
                   while it's in your inventory */
                if ((yours && !silent)
                    || (carried(egg) && mon.data.mlet === S_DRAGON_HE)) {
                    if (await tamedog_he(mon, null, false)) {
                        if (carried(egg) && mon.data.mlet !== S_DRAGON_HE)
                            mon.mtame = 20;
                    }
                }
                if (g.mvitals[mnum].mvflags & G_EXTINCT_HE)
                    break;  /* just made last one */
                mon2 = mon; /* in case makemon() fails on 2nd egg */
            }
            if (!mon)
                mon = mon2;
            hatchcount -= i;
            egg.quan -= hatchcount;
        }
    }

    if (mon) {
        let monnambuf = '', carriedby = '';
        const siblings = (hatchcount > 1);
        let redraw = false;

        if (cansee_hatchspot) {
            /* [bug?  m_monnam() yields accurate monster type
               regardless of hallucination] */
            monnambuf = `${siblings ? "some " : ""}${siblings
                ? makeplural(m_monnam_he(mon)) : an(m_monnam_he(mon))}`;
            /* we don't learn the egg type here because learning
               an egg type requires either seeing the egg hatch
               or being familiar with the egg already,
               as well as being able to see the resulting
               monster, checked below
            */
        }
        switch (egg.where) {
        case 'OBJ_INVENT':
            knows_egg = true; /* true even if you are blind */
            if (!cansee_hatchspot)
                await You_feel_he(`something ${locomotion_he(mon.data, "drop")
                                  } from your pack!`);
            else
                await You_see_to(`${monnambuf} ${locomotion_he(mon.data, "drop")
                                 } out of your pack!`);
            if (yours) {
                await pline(`${siblings ? "Their" : "Its"} ${
                    ing_suffix_he(cry_sound_he(mon))} ${
                    (mon.data.msound === MS_SILENT_HE || Deaf())
                        ? "seems" : "sounds"} like "${
                    flags.female ? "mommy" : "daddy"}${egg.spe ? "." : "?"}"`);
            } else if (mon.data.mlet === S_DRAGON_HE && !Deaf()) {
                /* SetVoice(mon, 0, 80, 0): no voice interface */
                await verbalize("Gleep!"); /* Mything eggs :-) */
            }
            break;

        case 'OBJ_FLOOR':
            if (cansee_hatchspot) {
                knows_egg = true;
                await You_see_to(`${monnambuf} hatch.`);
                redraw = true; /* update egg's map location */
            }
            break;

        case 'OBJ_MINVENT':
            if (cansee_hatchspot) {
                /* egg carrying monster might be invisible */
                mon2 = egg.ocarry;
                if (canseemon_he(mon2)
                    && (!mon2.wormno || cansee_to(mon2.mx, mon2.my))) {
                    carriedby = `${s_suffix_to(a_monnam_he(mon2))} pack`;
                    knows_egg = true;
                } else if (is_pool(mon.mx, mon.my)) {
                    carriedby = "empty water";
                } else {
                    carriedby = "thin air";
                }
                await You_see_to(`${monnambuf} ${locomotion_he(mon.data, "drop")
                                 } out of ${carriedby}!`);
            }
            break;
        default:
            throw new Error(`egg hatched where? (${egg.where})`);
        }

        if (cansee_hatchspot && knows_egg)
            learn_egg_type_he(mnum);

        if (egg.quan > 0) {
            /* still some eggs left; we didn't split the stack, just
               subtracted from quantity so weight needs to be updated;
               for remainder of stack, add a new, short hatch timer */
            attach_egg_hatch_timeout(egg, rnd(12));
            /* container_weight(arg) updates arg->owt, and if contained,
               its enclosing container arg->ocontainer (recursively)
               [egg won't be contained due to conditions imposed above] */
            container_weight_he(egg);
        } else if (carried(egg)) {
            useup_to(egg);
        } else {
            /* free egg here because we use it above */
            obj_extract_self_to(egg);
            obfree_to(egg, null);
            if ((mon = m_at_to(x, y)) && !(await hideunder_async_he(mon))
                && cansee_to(x, y))
                redraw = true;
        }
        if (redraw)
            newsym(x, y);
    }
}

// C ref: timeout.c see_lamp_flicker()
/* Print a lamp flicker message with tailer.  Only called if seen. */
async function see_lamp_flicker(obj, tailer) {
    switch (obj.where) {
    case 'OBJ_INVENT':
    case 'OBJ_MINVENT':
        await pline(`${Yname2_to(obj)} flickers${tailer}.`);
        break;
    case 'OBJ_FLOOR':
        await You_see_to(`${an_to(xname_to(obj))} flicker${tailer}.`);
        break;
    }
}

// C ref: timeout.c lantern_message()
/* Print a dimming message for brass lanterns.  Only called if seen. */
async function lantern_message(obj) {
    /* from adventure */
    switch (obj.where) {
    case 'OBJ_INVENT':
        await Your_to("lantern is getting dim.");
        if (Hallucination())
            await pline("Batteries have not been invented yet.");
        break;
    case 'OBJ_FLOOR':
        await You_see_to("a lantern getting dim.");
        break;
    case 'OBJ_MINVENT':
        await pline(`${s_suffix_to(Monnam_to(obj.ocarry))} lantern is getting dim.`);
        break;
    }
}

// C ref: timeout.c burn_object()
/*
 * Timeout callback for objects that are burning. E.g. lamps, candles.
 * See begin_burn() for meanings of obj->age and obj->spe.
 */
async function burn_object(arg, timeout) {
    let obj = arg.a_obj;
    let canseeit, need_newsym, need_invupdate, bytouch;
    let x = 0, y = 0;
    let whose = "";

    const menorah = obj.otyp === O_CANDELABRUM_OF_INVOCATION;
    const many = menorah ? obj.spe > 1 : obj.quan > 1;

    /* timeout while away */
    if (timeout !== game.moves) {
        const how_long = game.moves - timeout;

        if (how_long >= obj.age) {
            obj.age = 0;
            end_burn(obj, false);

            if (menorah) {
                obj.spe = 0; /* no more candles */
                obj.owt = weight_to(obj);
            } else if (obj.otyp === O_TALLOW_CANDLE || obj.otyp === O_WAX_CANDLE
                       || obj.otyp === O_POT_OIL) {
                let mtmp = null;

                if (obj.where === 'OBJ_FLOOR')
                    mtmp = m_at_to(obj.ox, obj.oy);
                /* get rid of candles and burning oil potions;
                   we know this object isn't carried by hero,
                   nor is it migrating */
                obj_extract_self_to(obj);
                obfree_to(obj, null);
                obj = null;
                if (mtmp)
                    maybe_unhide_at_to(mtmp.mx, mtmp.my);
            }

        } else {
            obj.age -= how_long;
            begin_burn(obj, true);
        }
        return;
    }

    /* only interested in INVENT, FLOOR, and MINVENT */
    const loc = get_obj_location(obj, 0);
    if (loc) {
        x = loc[0], y = loc[1];
        canseeit = !Blind() && cansee_to(x, y);
        /* set `whose[]' to be "Your " or "Fred's " or "The goblin's " */
        whose = Shk_Your_to(obj);
    } else {
        canseeit = false;
    }
    /* when carrying the light source, you can feel the heat from lit lamp
       or candle so you'll be notified when it burns out even if blind at
       the time; brass lantern doesn't radiate sufficient heat for that
       (however, inventory formatting drops "(lit)" so player can tell) */
    bytouch = (obj.where === 'OBJ_INVENT' && obj.otyp !== O_BRASS_LANTERN);
    need_newsym = need_invupdate = false;

    /* obj->age is the age remaining at this point.  */
    switch (obj.otyp) {
    case O_POT_OIL:
        /* this should only be called when we run out */
        if (canseeit) {
            switch (obj.where) {
            case 'OBJ_INVENT':
                need_invupdate = true;
                /*FALLTHRU*/
            case 'OBJ_MINVENT':
                await pline(`${whose}potion of oil has burnt away.`);
                break;
            case 'OBJ_FLOOR':
                await You_see_to("a burning potion of oil go out.");
                need_newsym = true;
                break;
            }
        }
        end_burn(obj, false); /* turn off light source */
        if (obj.where === 'OBJ_INVENT') { /* carried(obj) */
            await useupall_to(obj);
        } else {
            /* clear migrating obj's destination code before obfree
               to avoid false complaint of deleting worn item */
            if (obj.where === 'OBJ_MIGRATING')
                obj.owornmask = 0;
            obj_extract_self_to(obj);
            obfree_to(obj, null);
        }
        obj = null;
        break;

    case O_BRASS_LANTERN:
    case O_OIL_LAMP:
        switch (obj.age) {
        case 150:
        case 100:
        case 50:
            if (canseeit) {
                if (obj.otyp === O_BRASS_LANTERN)
                    await lantern_message(obj);
                else
                    await see_lamp_flicker(obj,
                                           obj.age === 50 ? " considerably" : "");
            }
            break;

        case 25:
            if (canseeit) {
                if (obj.otyp === O_BRASS_LANTERN) {
                    await lantern_message(obj);
                } else {
                    switch (obj.where) {
                    case 'OBJ_INVENT':
                    case 'OBJ_MINVENT':
                        await pline(`${Yname2_to(obj)} seems about to go out.`);
                        break;
                    case 'OBJ_FLOOR':
                        await You_see_to(`${an_to(xname_to(obj))} about to go out.`);
                        break;
                    }
                }
            }
            break;

        case 0:
            /* even if blind you'll know if holding it */
            if (canseeit || bytouch) {
                switch (obj.where) {
                case 'OBJ_INVENT':
                case 'OBJ_MINVENT':
                    if (obj.otyp === O_BRASS_LANTERN)
                        await pline(`${whose}lantern has run out of power.`);
                    else
                        await pline(`${Yname2_to(obj)} has gone out.`);
                    break;
                case 'OBJ_FLOOR':
                    if (obj.otyp === O_BRASS_LANTERN)
                        await You_see_to("a lantern run out of power.");
                    else
                        await You_see_to(`${an_to(xname_to(obj))} go out.`);
                    break;
                }
            }
            end_burn(obj, false);
            break;

        default:
            /*
             * Someone added fuel to the lamp while it was
             * lit. Just fall through and let begin_burn()
             * handle the new age.
             */
            break;
        }

        if (obj.age)
            begin_burn(obj, true);

        break;

    case O_CANDELABRUM_OF_INVOCATION:
    case O_TALLOW_CANDLE:
    case O_WAX_CANDLE:
        switch (obj.age) {
        case 75:
            if (canseeit)
                switch (obj.where) {
                case 'OBJ_INVENT':
                case 'OBJ_MINVENT':
                    await pline(`${whose}${menorah ? "candelabrum's " : ""}candle${
                        many ? "s are" : " is"} getting short.`);
                    break;
                case 'OBJ_FLOOR':
                    await You_see_to(`${menorah ? "a candelabrum's " : many ? "some "
                                                                     : "a "}candle${
                        many ? "s" : ""} getting short.`);
                    break;
                }
            break;

        case 15:
            if (canseeit)
                switch (obj.where) {
                case 'OBJ_INVENT':
                case 'OBJ_MINVENT':
                    await pline(`${whose}${menorah ? "candelabrum's " : ""}candle${
                        many ? "s'" : "'s"} flame${many ? "s" : ""} flicker${
                        many ? "" : "s"} low!`);
                    break;
                case 'OBJ_FLOOR':
                    await You_see_to(`${menorah ? "a candelabrum's " : many ? "some "
                                                                     : "a "}candle${
                        many ? "s'" : "'s"} flame${many ? "s" : ""} flicker low!`);
                    break;
                }
            break;

        case 0:
            /* we know even if blind and in our inventory */
            if (canseeit || bytouch) {
                if (menorah) {
                    switch (obj.where) {
                    case 'OBJ_INVENT':
                    case 'OBJ_MINVENT':
                        await pline(`${whose}candelabrum's flame${
                            many ? "s die" : " dies"}.`);
                        break;
                    case 'OBJ_FLOOR':
                        await You_see_to(`a candelabrum's flame${many ? "s" : ""} die.`);
                        break;
                    }
                } else {
                    switch (obj.where) {
                    case 'OBJ_INVENT':
                    case 'OBJ_MINVENT':
                        await pline(`${Yname2_to(obj)} ${many ? "are" : "is"} consumed!`);
                        break;
                    case 'OBJ_FLOOR':
                        /*
                          You see some wax candles consumed!
                          You see a wax candle consumed!
                         */
                        await You_see_to(`${many ? "some " : ""}${
                            many ? xname_to(obj) : an_to(xname_to(obj))} consumed!`);
                        need_newsym = true;
                        break;
                    }

                    /* post message */
                    await pline(Hallucination()
                                    ? (many ? "They shriek!" : "It shrieks!")
                                    : Blind() ? "" : (many ? "Their flames die."
                                                           : "Its flame dies."));
                }
            }
            end_burn(obj, false);

            if (menorah) {
                obj.spe = 0; /* no candles */
                obj.owt = weight_to(obj);
            } else {
                if (obj.where === 'OBJ_INVENT') { /* carried(obj) */
                    await useupall_to(obj);
                } else {
                    const onfloor = (obj.where === 'OBJ_FLOOR');

                    /* clear migrating obj's destination code
                       so obfree won't think this item is worn */
                    if (obj.where === 'OBJ_MIGRATING')
                        obj.owornmask = 0;
                    obj_extract_self_to(obj);
                    if (onfloor)
                        maybe_unhide_at_to(x, y);
                    obfree_to(obj, null);
                }
                obj = null;
            }
            break; /* case [age ==] 0 */

        default:
            /*
             * Someone added fuel (candles) to the menorah while
             * it was lit. Just fall through and let begin_burn()
             * handle the new age.
             */
            break;
        }

        if (obj && obj.age)
            begin_burn(obj, true);
        break; /* case [otyp ==] candelabrum|tallow_candle|wax_candle */

    default:
        console.error('impossible: burn_object: unexpected obj');
        break;
    }
    if (need_newsym)
        newsym(x, y);
    /* if (need_invupdate) update_inventory(): no perm_invent window */
}

// C ref: timeout.c begin_burn()
/*
 * Start a burn timeout on the given object. If not "already lit" then
 * create a light source for the vision system.  There had better not
 * be a burn already running on the object.
 *
 * Magic lamps stay lit as long as there's a genie inside, so don't start
 * a timer.
 *
 * Burn rules:
 *      potions of oil, lamps & candles:
 *              age = # of turns of fuel left
 *              spe = <unused>
 *      magic lamps:
 *              age = <unused>
 *              spe = 0 not lightable, 1 lightable forever
 *      candelabrum:
 *              age = # of turns of fuel left
 *              spe = # of candles
 *
 * Once the burn begins, the age will be set to the amount of fuel
 * remaining _once_the_burn_finishes_.  If the burn is terminated
 * early then fuel is added back.
 *
 * This use of age differs from the use of age for corpses and eggs.
 * For the latter items, age is when the object was created, so we
 * know when it becomes "bad".
 *
 * This is a "silent" routine - it should not print anything out.
 */
export function begin_burn(obj, already_lit) {
    let radius = 3;
    let turns = 0;
    let do_timer = true;

    if (obj.age === 0 && obj.otyp !== O_MAGIC_LAMP && !artifact_light(obj))
        return;

    switch (obj.otyp) {
    case O_MAGIC_LAMP:
        obj.lamplit = 1;
        do_timer = false;
        break;

    case O_POT_OIL:
        turns = obj.age;
        if (obj.odiluted)
            turns = Math.trunc((3 * turns + 2) / 4);
        radius = 1; /* very dim light */
        break;

    case O_BRASS_LANTERN:
    case O_OIL_LAMP:
        /* magic times are 150, 100, 50, 25, and 0 */
        if (obj.age > 150)
            turns = obj.age - 150;
        else if (obj.age > 100)
            turns = obj.age - 100;
        else if (obj.age > 50)
            turns = obj.age - 50;
        else if (obj.age > 25)
            turns = obj.age - 25;
        else
            turns = obj.age;
        break;

    case O_CANDELABRUM_OF_INVOCATION:
    case O_TALLOW_CANDLE:
    case O_WAX_CANDLE:
        /* magic times are 75, 15, and 0 */
        if (obj.age > 75)
            turns = obj.age - 75;
        else if (obj.age > 15)
            turns = obj.age - 15;
        else
            turns = obj.age;
        radius = candle_light_range(obj);
        break;

    default:
        /* [ALI] Support artifact light sources */
        if (artifact_light(obj)) {
            obj.lamplit = 1;
            do_timer = false;
            radius = arti_light_radius(obj);
        } else {
            /* impossible("begin burn: unexpected %s", xname(obj)) */
            console.error(`impossible: begin burn: unexpected ${obj.otyp}`);
            turns = obj.age;
        }
        break;
    }

    if (do_timer) {
        if (start_timer(turns, TIMER_OBJECT, BURN_OBJECT, obj_to_any(obj))) {
            obj.lamplit = 1;
            obj.age -= turns;
            /* if (carried(obj) && !already_lit) update_inventory(): no
               perm_invent window */
        } else {
            obj.lamplit = 0;
        }
    } else {
        /* if (carried(obj) && !already_lit) update_inventory() */
    }

    if (obj.lamplit && !already_lit) {
        const loc = get_obj_location(obj, CONTAINED_TOO | BURIED_TOO);

        if (loc)
            new_light_source(loc[0], loc[1], radius, LS_OBJECT, obj_to_any(obj));
        else
            console.error('impossible: begin_burn: can\'t get obj position');
    }
}

// C ref: timeout.c end_burn()
/*
 * Stop a burn timeout on the given object if timer attached.  Darken
 * light source.
 */
export function end_burn(obj, timer_attached) {
    if (!obj.lamplit) {
        /* impossible("end_burn: obj %s not lit", xname(obj)) */
        console.error(`impossible: end_burn: obj ${obj.otyp} not lit`);
        return;
    }

    if (obj.otyp === O_MAGIC_LAMP || artifact_light(obj))
        timer_attached = false;

    if (!timer_attached) {
        /* [DS] Cleanup explicitly, since timer cleanup won't happen */
        del_light_source(LS_OBJECT, obj_to_any(obj));
        obj.lamplit = 0;
        /* if (obj->where == OBJ_INVENT) update_inventory() */
    } else if (!stop_timer(BURN_OBJECT, obj_to_any(obj)))
        console.error(`impossible: end_burn: obj ${obj.otyp} not timed!`);
}

// C ref: timeout.c cleanup_burn()
/*
 * Cleanup a burning object if timer stopped.
 */
function cleanup_burn(arg, expire_time) {
    const obj = arg.a_obj;

    if (!obj.lamplit) {
        console.error('impossible: cleanup_burn: obj not lit');
        return;
    }

    del_light_source(LS_OBJECT, obj_to_any(obj));
    /* restore unused time */
    obj.age += expire_time - game.moves;
    obj.lamplit = 0;

    /* if (obj->where == OBJ_INVENT) update_inventory() */
}

// C ref: timeout.c do_storms()
export async function do_storms() {
    const g = game;
    const u = g.u;
    let nstrike;
    let x, y;
    let dirx, diry;
    let count;

    /* no lightning if not stormy level or too often, even then */
    if (!g.level.flags.stormy || rn2(8))
        return;

    /* the number of strikes is 8-log2(nstrike) */
    for (nstrike = rnd(64); nstrike <= 64; nstrike *= 2) {
        count = 0;
        do {
            x = rnd(P.COLNO - 1);
            y = rn2(P.ROWNO);
        } while (++count < 100 && g.level.at(x, y).typ !== P.CLOUD);

        if (count < 100) {
            dirx = rn2(3) - 1;
            diry = rn2(3) - 1;
            if (dirx !== 0 || diry !== 0) {
                /* BZ_M_SPELL(BZ_OFS_AD(AD_ELEC)): monster LIGHTNING spell */
                g.buzzer = null; /* unspecified attacker */
                await buzz(-10 - P.BZ_OFS_AD(AD_ELEC), 8, x, y, dirx, diry);
            }
        }
    }

    if (g.level.at(u.ux, u.uy).typ === P.CLOUD) {
        /* Inside a cloud during a thunderstorm is deafening. */
        /* Even if already deaf, we sense the thunder's vibrations. */
        /* Soundeffect(se_kaboom_boom_boom, 80); */
        await pline("Kaboom!!!  Boom!!  Boom!!");
        incr_itimeout(DEAF, rn1(20, 30));
        g.disp_botl = true;
        if (!u.uinvulnerable) {
            await stop_occupation();
            nomul(-3);
            g.multi_reason = "hiding from thunderstorm";
            g.nomovemsg = null;
        }
    } else
        await You_hear("a rumbling noise.");
}
