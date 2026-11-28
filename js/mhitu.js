// mhitu.js — monster attacks the hero: mattacku(), hitmu(), mdamageu(),
// hitmsg(), missmu(), wildmiss(), getmattk(), magic_negation(),
// passiveum() and could_seduce().
// C ref: mhitu.c.  Paths that aren't ported yet throw a 'not ported yet'
// error instead of skipping their rolls.

import { Ring_gone } from './do_wear.js';
import { is_hider as is_hider_mu, likes_gold as likes_gold_mu } from './mondata.js';
import { ceiling as ceiling_mu } from './dungeon.js';
import { remove_monster_at as remove_monster_at_mu, worm_move as worm_move_mu } from './worm.js';
import { enexto as enexto_mu, teleds as teleds_mu } from './teleport.js';
import { m_at as m_at_mu } from './makemon.js';
import { set_apparxy as set_apparxy_mu } from './monmove.js';
import { which_armor as which_armor_mu, find_mac as find_mac_mu } from './worn.js';
import { hard_helmet as hard_helmet_mu } from './do_wear.js';
import { m_monnam as m_monnam_mu } from './do_name.js';
import { level_objects_at as level_objects_at_mu } from './mkobj.js';
import { EGG as EGG_MU, GOLD_PIECE as GOLD_PIECE_MU } from './objects.js';
import { impossible as impossible_mu } from './hack.js';
import { unmul as unmul_mu } from './allmain.js';
import { mimic_obj_name } from './objnam.js';
import { TELEDS_ALLOW_DRAG as TELEDS_ALLOW_DRAG_MU, WORN_HELMET as WORN_HELMET_MU,
         M_AP_OBJECT as M_AP_OBJECT_MU, M_AP_NOTHING } from './const.js';
import { sticks } from './engrave.js';
import { Your } from './display.js';
import { some_mon_nam as some_mon_nam_fg } from './do_name.js';
import { split_mon } from './potion.js';
import { You, verbalize, You_hear } from './display.js';
import { DEADMONSTER } from './mon.js';
import { is_art } from './artifact.js';
import { poly_gender, rehumanize, polymon } from './polyself.js';
import { done } from './end.js';
import { STONING } from './const.js';
import { ureflects } from './mcastu.js';
import { m_canseeu } from './monmove.js';
import { killed } from './mon.js';
import { Stone_resistance } from './youprop.js';
import { stop_occupation } from './allmain.js';
import { game } from './gstate.js';
import { rn2, rnd, d, AC_VALUE } from './rng.js';
import { cansee } from './vision.js';
import { pline, bot, mon_visible, sensemon, You_feel } from './display.js';
import { nomul } from './hack.js';
import { Monnam, pronoun_gender, PRONOUN_HALLU } from './do_name.js';
import { monnear } from './mon.js';
import { canseemon, canspotmon, map_invisible } from './display.js';
import { find_offensive, use_offensive } from './muse.js';
import { mhitm_adtyping, mhitm_knockback } from './uhitm.js';
import { is_undead, is_vampshifter, is_demon, is_were, is_swimmer, perceives,
         is_orc, dmgtype, is_neuter, is_animal, unsolid, hides_under,
         is_whirly, thick_skinned, nolimbs, touch_petrifies, digests, flaming,
         resists_ston, dmgtype_fromattack, attacktype,
         passes_walls } from './mondata.js';
import { midnight, night } from './calendar.js';
import { new_were, were_summon } from './were.js';
import { growl_sound } from './sounds.js';
import { an, makeplural } from './objnam.js';
import { In_hell } from './dungeon.js';
import { PROT_FROM_SHAPE_CHANGERS } from './const.js';
import { ART_STORMBRINGER, ART_VORPAL_BLADE } from './artilist.js';
import { resists_cold } from './mondata.js';
import { CORPSE, is_pole, is_wet_towel, is_weptool as
         is_weptool_mu } from './objects.js';
import { IS_WATERWALL, isok } from './const.js';
import * as M from './monsters.js';
import { mons, AT_NONE, AT_CLAW, AT_KICK, AT_BITE, AT_STNG, AT_TUCH,
         AT_BUTT, AT_TENT, AT_HUGS, AT_GAZE, AT_EXPL, AT_BOOM, AT_ENGL,
         AT_BREA, AT_SPIT, AT_WEAP, AT_MAGC, AD_SSEX, AD_SEDU, AD_SITM,
         AD_DISE, AD_PEST, AD_FAMN, AD_DREN, AD_STCK, AD_POLY, AD_DRIN,
         AD_PHYS, AD_ACID, AD_STON, AD_ENCH, AD_COLD } from './monsters.js';
import { M_ATTK_MISS, M_ATTK_HIT, M_ATTK_AGR_DIED, M_ATTK_AGR_DONE, NATTK,
         NON_PM, INVIS, DISPLACED, SEE_INVIS, BLINDED, CONFLICT,
         HALF_PHDAM, PROTECTION, COLD_RES, W_ARMOR, W_AMUL, TT_PIT, HALLUC,
         NEED_WEAPON, NEED_HTH_WEAPON, P_POLEARMS, P_LANCE, P_WHIP,
         is_pit } from './const.js';
import { t_at } from './trap.js';
import { msummon } from './minion.js';
import { objects, AMULET_OF_GUARDING, WEAPON_CLASS, TOOL_CLASS, TOWEL,
         PIERCE } from './objects.js';
import { mon_wield_item, hitval } from './weapon.js';
import { thrwmu, spitmu, breamu } from './mthrowu.js';
import { castmu, buzzmu } from './mcastu.js';
import { Is_rogue_level, DIED, DEAF } from './const.js';
import { yyyymmdd } from './calendar.js';
import { PRONOUN_NO_IT, Mgender, mon_nam, noit_mon_nam,
         noit_Monnam } from './do_name.js';
import { ARMOR_CLASS, ARM_GLOVES, RIN_ADORNMENT } from './objects.js';
import { discover_object, observe_object, makeknown } from './o_init.js';
import { FEMALE, A_CHA, A_INT, A_CON, A_WIS, A_DEX, A_STR, HAND, HAIR,
         RIGHT_RING, LEFT_RING, RLOC_MSG, A_CHAOTIC,
         KILLED_BY } from './const.js';
import { unresponsive, remove_worn_item, mpickobj } from './steal.js';
import { stop_donning, Ring_on } from './do_wear.js';
import { welded } from './wield.js';
import { ACURR, adjattrib, exercise, adjalign } from './attrib.js';
import { safe_qbuf } from './pickup.js';
import { tty_yn_function } from './wintty.js';
import { yname, cloak_simple_name, suit_simple_name,
         helm_simple_name } from './objnam.js';
import { freeinv, prinv } from './invent.js';
import { the } from './iactions.js';
import { body_part } from './insight.js';
import { setworn } from './worn.js';
import { urgent_pline } from './display.js';
import { tele_restrict, rloc } from './teleport.js';
import { rn1 } from './rng.js';
import { resists_drli } from './mondata.js';
import { losexp, pluslvl } from './exper.js';
import { losehp, Maybe_Half_Phys } from './trap.js';
import { money_cnt } from './u_init.js';
import { currency } from './insight.js';
import { money2mon } from './shk.js';

import { FAST, SICK_RES, SICK, NEUTRAL, SICK_NONVOMITABLE } from './const.js';
import { OILSKIN_CLOAK } from './objects.js';
import { make_sick, make_blinded, make_hallucinated } from './potion.js';
import { resists_blnd, defended } from './mondata.js';
import { mondead, wake_nearto } from './mon.js';
import { WATER, PASSES_WALLS, SLOW_DIGESTION, SHOCK_RES, TT_WEB, RLOC_NOMSG, IS_OBSTRUCTED, IS_TREE, IRONBARS, MAGICAL_BREATHING, ACID_RES, FIRE_RES, M_SEEN_ACID, M_SEEN_ELEC, M_SEEN_COLD, M_SEEN_FIRE } from './const.js';
import { closed_door, sobj_at, place_monster } from './makemon.js';
import { BOULDER } from './objects.js';
import { s_suffix, upstart, mdistu } from './hacklib.js';
import { set_ustuck, monstseesu, monstunseesu } from './uhitm.js';
import { placebc, unplacebc } from './ball.js';
import { minstapetrify } from './trap.js';
import { docrt, newsym, flush_screen, swallowed } from './display.js';
import { mnexto } from './teleport.js';
import { spoteffects } from './hack.js';
import { attacktype_fordmg, Resists_Elem } from './mondata.js';
import { reset_occupations } from './do.js';
import { tty_display_nhwindow } from './wintty.js';
import { STONE_RES } from './const.js';
import { LEASH } from './objects.js';
import { reset_utrap, drain_en } from './trap.js';
import { vision_recalc } from './vision.js';
import { can_blnd } from './mondata.js';
import { burn_away_slime } from './potion.js';
import {
    Fire_resistance, Cold_resistance, Shock_resistance, Acid_resistance, Sick_resistance,
    Blind, Hallucination, Deaf, See_invisible, Invis, Displaced, Conflict, HMagical_breathing,
    EMagical_breathing, Underwater, Passes_walls, Slow_digestion, Half_physical_damage, Fast,
    Reflecting, Unaware as Unaware_mh
} from './youprop.js';
import { Upolyd, m_next2u, u_at } from './const.js';
import { done_in_by } from './end.js';
import { ART_SNICKERSNEE } from './artilist.js';
import { genders } from './role.js';
import { xname, doname } from './objnam.js';
import { tp_sensemon, vobj_at } from './display.js';
import { Amonnam } from './do_name.js';
import { is_pool } from './makemon.js';
import { DETECT_MONSTERS } from './const.js';
import { W_ACCESSORY as W_ACCESSORY_MU, W_WEP as W_WEP_MU } from './const.js';
import { WEAPON_CLASS as WEAPON_CLASS_MU } from './objects.js';
import { protects as protects_mu } from './artifact.js';
import { couldsee as couldsee_mh } from './vision.js';
import { m_seenres as m_seenres_mh } from './muse.js';
import { cvt_adtyp_to_mseenres as cvt_adtyp_to_mseenres_mh } from './mondata.js';
import { REFLECTING as REFLECTING_MH, CONFUSION as CONFUSION_MH,
         STUNNED as STUNNED_MH, TIMEOUT as TIMEOUT_MH,
         BOLT_LIM as BOLT_LIM_MH } from './const.js';
import { make_confused as make_confused_mh,
         make_stunned as make_stunned_mh } from './potion.js';
import { burnarmor as burnarmor_mh, ignite_items as ignite_items_mh } from './trap.js';
import { destroy_items as destroy_items_mh } from './zap.js';
import { xkilled as xkilled_mu } from './mon.js';
import { resists_cold as resists_cold_mu } from './mondata.js';
import { XKILL_NOMSG as XKILL_NOMSG_MU } from './const.js';
import { mon_explodes } from './explode.js';
import { vtense } from './objnam.js';
import { pline_The } from './display.js';
import { number_leashed, snuff_lit, unleash_all } from './apply.js';
import { haseyes as haseyes_mu, resists_fire as resists_fire_mu,
         resists_elec as resists_elec_mu } from './mondata.js';
import { pmname as pmname_mu } from './do_name.js';
import { MALE as MALE_MU } from './const.js';
import { mon_reflects as mon_reflects_mu } from './muse.js';
import { paralyze_monst as paralyze_monst_mu } from './mhitm.js';
import { shieldeff as shieldeff_mu } from './display.js';
import { golemeffects as golemeffects_mu } from './mon.js';
import { stagger as stagger_mu } from './uhitm.js';
import { pline_mon, set_msg_xy } from './display.js';
import { hliquid as hliquid_pu } from './potion.js';
import { resists_acid as resists_acid_pu, resists_ston as resists_ston_pu,
         poly_when_stoned as poly_when_stoned_pu } from './mondata.js';
import { erode_armor as erode_armor_pu } from './uhitm.js';
import { acid_damage as acid_damage_pu } from './trap.js';
import { attk_protection as attk_protection_pu } from './mhitm.js';
import { mattackm as mattackm_mu } from './mhitm.js';
import { dismount_steed as dismount_steed_mu } from './steed.js';
import { Some_Monnam as Some_Monnam_mu } from './do_name.js';
import { amorphous as amorphous_mu } from './mondata.js';
import { M_ATTK_DEF_DIED as M_ATTK_DEF_DIED_MU,
         DISMOUNT_ENGULFED as DISMOUNT_ENGULFED_MU } from './const.js';
import { mon_to_stone as mon_to_stone_pu } from './mon.js';
import { drain_item as drain_item_pu } from './zap.js';
import { W_ARMG as W_ARMG_PU, ERODE_CORRODE as ERODE_CORRODE_PU } from './const.js';
import { killer } from './topten.js';
import { makemon as makemon_cu } from './makemon.js';
import { christen_monst } from './do_name.js';
import { initedog } from './dog.js';
import { monsndx as monsndx_cu } from './mondata.js';
import { NO_MINVENT, MM_EDOG, MM_NOMSG as MM_NOMSG_CU, G_EXTINCT as G_EXTINCT_CU } from './const.js';

/* C ref: global.h LARGEST_INT */
const LARGEST_INT = 32767;

/* C ref: mhitu.c static mon_currwep */
let mon_currwep = null;

/* mondata.h */
/* C ref: mondata.h gender() / pronoun_gender() subset */
function gender(mon) { return mon.female ? 1 : 0; }

/* C ref: obj.h is_pole(), is_art() */
/* C ref: you.h -- pronoun macros for the hero and for monsters */
/* #define uhe() (genders[flags.female ? 1 : 0].he) */
export function uhe() { return genders[game.flags.female ? 1 : 0].he; }
export function uhim() { return genders[game.flags.female ? 1 : 0].him; }
export function uhis() { return genders[game.flags.female ? 1 : 0].his; }
/* #define mhe(mtmp) (genders[pronoun_gender(mtmp, PRONOUN_HALLU)].he) */
export function mhe(mtmp) { return genders[pronoun_gender(mtmp, PRONOUN_HALLU)].he; }
export function mhim(mtmp) { return genders[pronoun_gender(mtmp, PRONOUN_HALLU)].him; }
export function mhis(mtmp) { return genders[pronoun_gender(mtmp, PRONOUN_HALLU)].his; }
/* #define noit_mhe(mtmp) \
       (genders[pronoun_gender(mtmp, PRONOUN_NO_IT | PRONOUN_HALLU)].he) */
export function noit_mhe(mtmp) {
    return genders[pronoun_gender(mtmp, PRONOUN_NO_IT | PRONOUN_HALLU)].he;
}
export function noit_mhim(mtmp) {
    return genders[pronoun_gender(mtmp, PRONOUN_NO_IT | PRONOUN_HALLU)].him;
}
export function noit_mhis(mtmp) {
    return genders[pronoun_gender(mtmp, PRONOUN_NO_IT | PRONOUN_HALLU)].his;
}

// C ref: mhitu.c mswings_verb()
/* strike types P|S|B: Pierce (pointed: stab) => "thrusts",
   Slash (edged: slice) or whack (blunt: Bash) => "swings" */
export function mswings_verb(
    mwep, /* attacker's weapon */
    bash) /* True: using polearm while too close */
{
    let verb;
    const otyp = mwep.otyp,
        /* (monsters don't actually wield towels, wet or otherwise) */
        lash = (objects[otyp].oc_skill === P_WHIP || is_wet_towel(mwep)),
        /* some weapons can have more than one strike type; for those,
           give a mix of thrust and swing (caller doesn't care either way) */
        thrust = ((objects[otyp].oc_dir & PIERCE) !== 0
                  && ((objects[otyp].oc_dir & ~PIERCE) === 0 || !rn2(2)));

    verb = bash ? "bashes with" /*sigh*/
           : lash ? "lashes"
             : thrust ? "thrusts"
               : "swings";
    /* (might have caller also pass attacker's formatted name so that
       if hallucination makes that be plural, we could use vtense() to
       adjust the result to match) */
    return verb;
}

// C ref: mhitu.c mswings()
/* monster swings obj */
async function mswings(
    mtmp,  /* attacker */
    otemp, /* attacker's weapon */
    bash)  /* True: polearm used at too close range */
{
    if (game.flags.verbose && !Blind() && mon_visible(mtmp)) {
        await pline_mon(mtmp, `${Monnam(mtmp)} ${mswings_verb(otemp, bash)} ${
            (otemp.quan > 1) ? "one of " : ""}${mhis(mtmp)} ${xname(otemp)}.`);
    }
}

// C ref: mhitu.c mpoisons_subj()
/* return how a poison attack was delivered */
export function mpoisons_subj(mtmp, mattk) {
    if (mattk.aatyp === AT_WEAP) {
        const mwep = (mtmp === game.youmonst) ? game.uwep : (mtmp.mw || null);
        /* "Foo's attack was poisoned." is pretty lame, but at least
           it's better than "sting" when not a stinging attack... */
        return (!mwep || !mwep.otrapped /* opoisoned */) ? "attack" : "weapon";
    } else {
        return (mattk.aatyp === AT_TUCH) ? "contact"
               : (mattk.aatyp === AT_GAZE) ? "gaze"
                 : (mattk.aatyp === AT_BITE) ? "bite" : "sting";
    }
}

// C ref: mhitu.c u_slow_down()
/* called when your intrinsic speed is taken away */
export async function u_slow_down() {
    game.u.uprops[FAST].intrinsic = 0; /* HFast = 0L */
    if (!Fast())
        await pline("You slow down."); /* You() */
    else /* speed boots */
        await pline("Your quickness feels less natural."); /* Your() */
    await exercise(A_DEX, false);
}

// C ref: mhitu.c diseasemu()
export async function diseasemu(mdat) {
    const u = game.u;
    if (Sick_resistance()) {
        await You_feel("a slight illness.");
        return false;
    } else {
        const Sick = u.uprops[SICK].intrinsic;
        await make_sick(Sick ? Math.trunc(Sick / 3) + 1 : rn1(ACURR(A_CON), 20),
                        mdat.pmnames[NEUTRAL], true, SICK_NONVOMITABLE);
        return true;
    }
}

// C ref: mhitu.c u_slip_free()
/* check whether slippery clothing protects from hug or wrap attack */
export async function u_slip_free(mtmp, mattk) {
    let obj;

    /* greased armor does not protect against AT_ENGL+AD_WRAP */
    if (mattk.aatyp === AT_ENGL)
        return false;

    obj = (game.uarmc ? game.uarmc : game.uarm);
    if (!obj)
        obj = game.uarmu;
    if (mattk.adtyp === AD_DRIN)
        obj = game.uarmh;

    /* if your cloak/armor is greased, monster slips off; this
       protection might fail (33% chance) when the armor is cursed */
    if (obj && (obj.greased || obj.otyp === OILSKIN_CLOAK)
        && (!obj.cursed || rn2(3))) {
        await pline_mon(mtmp, `${Monnam(mtmp)} ${
            (mattk.adtyp === M.AD_WRAP) ? "slips off of"
                                        : "grabs you, but cannot hold onto"} your ${
            obj.greased ? "greased" : "slippery"} ${
            /* avoid "slippery slippery cloak"
               for undiscovered oilskin cloak */
            (obj.greased || objects[obj.otyp].oc_name_known)
                ? xname(obj)
                : cloak_simple_name(obj)}!`);

        if (obj.greased && !rn2(2)) {
            await pline("The grease wears off."); /* pline_The() */
            obj.greased = 0;
            /* update_inventory() -- no perm_invent window */
        }
        return true;
    }
    return false;
}

// C ref: mhitu.c hitmsg()
/* monster hits hero */
export async function hitmsg(mtmp, mattk) {
    let compat;
    let verb = null, punct = '!';
    let Monst_name = Monnam(mtmp);

    /* Note: if opposite gender, "seductively";
       if same gender, "engagingly" for nymph, normal msg for others. */
    if ((compat = could_seduce(mtmp, game.youmonst, mattk)) !== 0
        && !mtmp.mcan && !mtmp.mspec_used) {
        await pline_mon(mtmp, `${Monst_name} ${
            !Blind() ? "smiles at" : !Deaf() ? "talks to" : "touches"} you ${
            (compat === 2) ? "engagingly" : "seductively"}.`);
    } else {
        switch (mattk.aatyp) {
        case AT_BITE:
            verb = 'bites';
            break;
        case AT_KICK:
            if (thick_skinned(game.youmonst.data))
                punct = '.';
            verb = 'kicks';
            break;
        case AT_STNG:
            verb = 'stings';
            break;
        case AT_BUTT:
            verb = 'butts';
            break;
        case AT_TUCH:
            verb = 'touches you';
            break;
        case AT_TENT:
            verb = "tentacles suck your brain";
            Monst_name = s_suffix(Monst_name);
            break;
        case AT_EXPL:
        case AT_BOOM:
            verb = 'explodes';
            break;
        default:
            verb = 'hits';
        }
        /* if a monster hits more than once with similar attack, say so */
        const prev = game.hitmsg_prev;
        const again = (mtmp.m_id === game.hitmsg_mid
                       && prev != null
                       /* mattk == gh.hitmsg_prev + 1: never when the
                          previous attack was getmattk()'s alt_attk_buf */
                       && prev.idx >= 0
                       && mattk === mtmp.data.mattk[prev.idx + 1]
                       && prev.mdat === mtmp.data
                       && mattk.aatyp === prev.attk.aatyp) ? ' again' : '';
        await pline_mon(mtmp, `${Monst_name} ${verb}${again}${punct}`);
    }
    game.hitmsg_mid = mtmp.m_id;
    game.hitmsg_prev = { attk: mattk, mdat: mtmp.data,
                         idx: mtmp.data.mattk.indexOf(mattk) };
}

// C ref: mhitu.c missmu()
/* monster missed you */
async function missmu(mtmp, nearmiss, mattk) {
    game.hitmsg_mid = 0;
    game.hitmsg_prev = null;

    if (!canspotmon(mtmp))
        map_invisible(mtmp.mx, mtmp.my);

    if (could_seduce(mtmp, game.youmonst, mattk) && !mtmp.mcan)
        await pline_mon(mtmp, `${Monnam(mtmp)} pretends to be friendly.`);
    else
        await pline_mon(mtmp, `${Monnam(mtmp)} ${(nearmiss && game.flags.verbose) ? 'just ' : ''}misses!`);

    await stop_occupation();
}

// C ref: mhitu.c wildmiss()
/* monster attacked wrong location due to monster blindness, hero
   invisibility, hero displacement, or hero being underwater */
async function wildmiss(mtmp, mattk) {
    const unotseen = (!mtmp.mcansee || (Invis() && !perceives(mtmp.data))),
          unotthere = Displaced(), usubmerged = Underwater();

    if (!unotseen && !unotthere && !usubmerged)
        return; /* impossible("attacks you without knowing your location?") */

    if (!game.flags.verbose)
        return;
    /* no feedback if hero doesn't see the monster's spot */
    if (!cansee(mtmp.mx, mtmp.my))
        return;
    /* maybe it's attacking an image around the corner? */

    const compat = ((mattk.adtyp === AD_SEDU || mattk.adtyp === AD_SSEX)
                    ? could_seduce(mtmp, game.youmonst, mattk) : 0);
    const Monst_name = Monnam(mtmp);

    set_msg_xy(mtmp.mx, mtmp.my);
    if (unotseen) { /* !mtmp->cansee || (Invis && !perceives(mtmp->data)) */
        const swings = (mattk.aatyp === AT_BITE) ? "snaps"
                       : (mattk.aatyp === AT_KICK) ? "kicks"
                         : (mattk.aatyp === AT_STNG
                            || mattk.aatyp === AT_BUTT
                            || nolimbs(mtmp.data)) ? "lunges"
                           : "swings";

        if (compat) {
            await pline(`${Monst_name} tries to touch you and misses!`);
        } else {
            switch (rn2(3)) {
            case 0:
                await pline(`${Monst_name} ${swings} wildly and misses!`);
                break;
            case 1:
                await pline(`${Monst_name} attacks a spot beside you.`);
                break;
            case 2:
                await pline(`${Monst_name} strikes at ${
                    (isok(mtmp.mux, mtmp.muy)
                     && IS_WATERWALL(game.level.at(mtmp.mux, mtmp.muy).typ)) /* is_waterwall() */
                        ? "empty water"
                        : "thin air"}!`);
                break;
            default:
                await pline(`${Monst_name} ${swings} wildly!`);
                break;
            }
        }
    } else if (unotthere) { /* Displaced */
        /* give 'displaced' message even if hero is Blind */
        if (compat)
            await pline(`${Monst_name} smiles ${(compat === 2) ? "engagingly" : "seductively"} at your ${Invis() ? "invisible " : ""}displaced image...`);
        else
            await pline(`${Monst_name} strikes at your ${Invis() ? "invisible " : ""}displaced image and misses you!`);
    } else if (usubmerged) { /* Underwater */
        /* monsters may miss especially on water level where
           bubbles shake the player here and there */
        if (compat)
            await pline(`${Monst_name} reaches towards your distorted image.`);
        else
            await pline(`${Monst_name} is fooled by water reflections and misses!`);
    }
}

// C ref: mhitu.c getmattk() -- with the hero as defender
/* select a monster's next attack, possibly substituting for its usual one */
export function getmattk(magr, mdef, indx, prev_result) {
    const mptr = magr.data;
    let attk = mptr.mattk[indx];
    const weap = (magr === game.youmonst) ? game.uwep : (magr.mw || null); /* MON_WEP() */
    const udefend = (mdef === game.youmonst);

    /* honor SEDUCE=0: SYSOPT_SEDUCE is on in the recorded games */

    if (indx > 0 && prev_result[indx - 1] > M_ATTK_MISS
        && (attk.adtyp === AD_DISE || attk.adtyp === AD_PEST
            || attk.adtyp === AD_FAMN)
        && attk.adtyp === mptr.mattk[indx - 1].adtyp) {
        attk = { ...attk, adtyp: M.AD_STUN };
    /* make drain-energy damage be somewhat in proportion to energy */
    } else if (attk.adtyp === AD_DREN && udefend) {
        const u = game.u;
        const ulev = Math.max(u.ulevel, 6);

        attk = { ...attk }; /* *alt_attk_buf = *attk */
        /* 3.6.0 used 4d6 but since energy drain came out of max energy
           once current energy was gone, that tended to have a severe
           effect on low energy characters; it's now 2d6 with adjustments */
        if (u.uen <= 5 * ulev && attk.damn > 1) {
            attk.damn -= 1; /* low energy: 2d6 -> 1d6 */
            if (u.uenmax <= 2 * ulev && attk.damd > 3)
                attk.damd -= 3; /* very low energy: 1d6 -> 1d3 */
        } else if (u.uen > 12 * ulev) {
            attk.damn += 1; /* high energy: 2d6 -> 3d6 */
            if (u.uenmax > 20 * ulev)
                attk.damd += 3; /* very high energy: 3d6 -> 3d9 */
            /* note: 3d9 is slightly higher than previous 4d6 */
        }
    } else if (magr.mspec_used && (attk.aatyp === AT_ENGL
                                   || attk.aatyp === AT_HUGS
                                   || attk.adtyp === AD_STCK
                                   || attk.adtyp === AD_POLY)) {
        const wimpy = (attk.damd === 0); /* lichen, violet fungus */

        /* can't re-engulf or re-grab yet; switch to simpler attack */
        attk = { ...attk };
        if (attk.adtyp === AD_ACID || attk.adtyp === M.AD_ELEC
            || attk.adtyp === AD_COLD || attk.adtyp === M.AD_FIRE) {
            attk.aatyp = AT_TUCH;
        } else {
            attk.aatyp = AT_CLAW; /* attack message will be "<foo> hits" */
            attk.adtyp = AD_PHYS;
        }
        attk.damn = 1; /* relatively weak: 1d6 */
        attk.damd = 6;
        if (wimpy && attk.aatyp === AT_CLAW) {
            attk.aatyp = AT_TUCH;
            attk.damn = attk.damd = 0;
        }
    } else if (indx === 0 && magr !== game.youmonst
               && attk.aatyp === AT_WEAP && attk.adtyp !== AD_PHYS
               && !(mptr.mattk[1].aatyp === AT_WEAP
                    && mptr.mattk[1].adtyp === AD_PHYS)
               && (magr.mcan
                   || (weap && ((weap.otyp === CORPSE
                                 && touch_petrifies(mons[weap.corpsenm]))
                                || weap.oartifact === ART_STORMBRINGER /* is_art() */
                                || weap.oartifact === ART_VORPAL_BLADE)))) {
        /* barrow wight, Nazgul, erinys have weapon attack for non-physical
           damage; force physical damage if attacker has been cancelled or
           if weapon is sufficiently interesting */
        attk = { ...attk, adtyp: AD_PHYS };
    } else if (indx === 0 && attk.aatyp === AT_TUCH && attk.adtyp === AD_COLD
               && (udefend ? Cold_resistance()
                           : resists_cold(mdef))
               /* don't substitute if target is immune to normal damage */
               && mdef.data !== mons[M.PM_SHADE]) {
        /* liches have a touch attack for cold damage and also a spell
           attack; change the touch damage from cold to physical if
           target will resist */
        attk = { ...attk, adtyp: AD_PHYS };
        /* lessen new physical damage compared to old cold damage */
        attk.damn = Math.trunc((attk.damn + 1) / 2);
        if (attk.damd === 10)
            attk.damd = 6;
    }

    /* elementals on their home plane do double damage:
       is_home_elemental() needs the elemental planes */
    return attk;
}

// C ref: mhitu.c calc_mattacku_vars()
function calc_mattacku_vars(mtmp, v) {
    v.ranged = (mdistu(mtmp) > 3);
    v.range2 = !monnear(mtmp, mtmp.mux, mtmp.muy);
    v.foundyou = u_at(mtmp.mux, mtmp.muy);
    v.youseeit = canseemon(mtmp);

    /* do_attack() uses bhitpos to set/clear notonhead; do likewise here */
    game.bhitpos = { x: game.u.ux, y: game.u.uy };
    game.notonhead = false;
}

// C ref: mhitu.c mtrapped_in_pit()
/* return TRUE iff monster or hero is trapped in a (spiked) pit */
export function mtrapped_in_pit(mtmp) {
    let ttmp = null;

    if (mtmp === game.youmonst)
        ttmp = (game.u.utrap && game.u.utraptype === TT_PIT)
               ? t_at(game.u.ux, game.u.uy) : null;
    else
        ttmp = mtmp.mtrapped ? t_at(mtmp.mx, mtmp.my) : null;

    if (ttmp && is_pit(ttmp.ttyp))
        return true;
    return false;
}

// C ref: mhitu.c mattacku()
/*
 * mattacku: monster attacks you
 *      returns 1 if monster dies (e.g. "yellow light"), 0 otherwise
 */

// C ref: mhitu.c summonmu() -- demons summoning demons, were creatures
// changing form and summoning critters; extracted from mattacku()
async function summonmu(mtmp, youseeit) {
    let mdat = mtmp.data;

    /*
     * Extracted from mattacku() to reduce clutter there.
     * Caller has verified that 'mtmp' hasn't been cancelled
     * and isn't a shapechanger.
     */

    if (is_demon(mdat)) {
        if (mdat !== mons[M.PM_BALROG] && mdat !== mons[M.PM_AMOROUS_DEMON]) {
            if (!rn2(In_hell(game.u.uz) ? 10 : 16))
                await msummon(mtmp);
        }
        return; /* no such thing as a demon were creature, so we're done */
    }

    if (is_were(mdat)) {
        const Prot_shape = !!(game.u.uprops[PROT_FROM_SHAPE_CHANGERS].intrinsic
                              || game.u.uprops[PROT_FROM_SHAPE_CHANGERS].extrinsic);
        /* if hero has Protection_from_shape_changers, new_were() will work
           in the critter-to-human direction but be a no-op the other way;
           we repeat the criteria here for clarity */
        if ((mdat.mflags2 & M.M2_HUMAN) !== 0) { /* is_human(): maybe switch to animal form */
            if (!Prot_shape && !rn2(5 - (night() * 2)))
                await new_were(mtmp);
        } else { /* maybe switch to back human form */
            if (Prot_shape || !rn2(30))
                await new_were(mtmp);
        }
        mdat = mtmp.data; /* form change invalidates cached value */

        /* maybe summon compatible critters;
           not blocked by Protection_from_shape_changers */
        if (!rn2(10)) {
            const out = { visible: 0, genbuf: "creature" };

            if (youseeit)
                await pline_mon(mtmp, `${Monnam(mtmp)} summons help!`);
            const numhelp = await were_summon(mdat, false, out);
            const numseen = out.visible, genericwere = out.genbuf;
            if (youseeit) {
                if (numhelp > 0) {
                    if (numseen === 0)
                        await You_feel("hemmed in.");
                } else {
                    await pline("But none comes.");
                }
            } else {
                let from_nowhere;

                if (!Deaf()) {
                    await pline(`Something ${makeplural(growl_sound(mtmp))}!`);
                    from_nowhere = "";
                } else {
                    from_nowhere = " from nowhere";
                }
                if (numhelp > 0) {
                    if (numseen < 1) {
                        await You_feel("hemmed in.");
                    } else {
                        let buf;
                        if (numseen === 1)
                            buf = `${an(genericwere)} appears`;
                        else
                            buf = `${makeplural(genericwere)} appear`;
                        await pline(`${upstart(buf)}${from_nowhere}!`);
                    }
                } /* else no help came; but you didn't know it tried */
            }
        } /* summon critters */
        return;
    } /* were creature */
}

export async function mattacku(mtmp) {
    const u = game.u;
    let mattk;
    let i, j = 0, tmp;
    const sum = new Array(NATTK).fill(M_ATTK_MISS);
    let mdat = mtmp.data;
    const v = { ranged: false, range2: false, foundyou: false, youseeit: false };
    let skipnonmagc = false;

    calc_mattacku_vars(mtmp, v);

    if (!v.ranged)
        nomul(0);
    if (DEADMONSTER(mtmp))
        return 1;
    if (Underwater() && !is_swimmer(mtmp.data))
        return 0;

    /* If swallowed, can only be affected by u.ustuck */
    if (u.uswallow) {
        if (mtmp !== u.ustuck)
            return 0;
        u.ustuck.mux = u.ux;
        u.ustuck.muy = u.uy;
        if (u.uinvulnerable)
            return 0; /* stomachs can't hurt you! */
        v.range2 = false;
        v.foundyou = true;
    } else if (u.usteed) {
        if (mtmp === u.usteed)
            /* Your steed won't attack you */
            return 0;
        /* Orcs like to steal and eat horses and the like */
        if (!rn2(is_orc(mtmp.data) ? 2 : 4) && m_next2u(mtmp)) {
            /* attack your steed instead; 'bhitpos' and 'notonhead' are
               already set from targeting hero */
            i = await mattackm_mu(mtmp, u.usteed);
            if ((i & M_ATTK_AGR_DIED) !== 0)
                return 1;
            /* make sure steed is still alive and within range */
            if ((i & M_ATTK_DEF_DIED_MU) !== 0 || !u.usteed
                || !m_next2u(mtmp))
                return 0;
            /* Let your steed retaliate */
            game.bhitpos.x = mtmp.mx, game.bhitpos.y = mtmp.my;
            game.notonhead = false;
            return !!((await mattackm_mu(u.usteed, mtmp)) & M_ATTK_DEF_DIED_MU) ? 1 : 0;
        }
    }

    /* Ugender */
    const Ugender_mu = (Upolyd() ? u.mfemale : game.flags.female) ? 1 : 0;

    if (u.uundetected && !v.range2 && v.foundyou && !u.uswallow) {
        if (!canspotmon(mtmp))
            map_invisible(mtmp.mx, mtmp.my);
        u.uundetected = 0;
        if (is_hider_mu(game.youmonst.data) && u.umonnum !== M.PM_TRAPPER) {
            /* ceiling hider */
            const cc = { x: 0, y: 0 }; /* maybe we need a unexto() function? */
            let obj;

            await You(`fall from the ${ceiling_mu(u.ux, u.uy)}!`);
            /* take monster off map now so that its location
               is eligible for placing hero; we assume that a
               removed monster remembers its old spot <mx,my> */
            remove_monster_at_mu(mtmp.mx, mtmp.my);
            if (!enexto_mu(cc, u.ux, u.uy, game.youmonst.data)
                /* a fish won't voluntarily swap positions
                   when it's in water and hero is over land */
                || (mtmp.data.mlet === M.S_EEL
                    && is_pool(mtmp.mx, mtmp.my)
                    && !is_pool(u.ux, u.uy))) {
                /* couldn't find any spot for hero; this used to
                   kill off attacker, but now we just give a "miss"
                   message and keep both mtmp and hero at their
                   original positions; hero has become unconcealed
                   so mtmp's next move will be a regular attack */
                place_monster(mtmp, mtmp.mx, mtmp.my); /* put back */
                newsym(u.ux, u.uy); /* u.uundetected was toggled */
                await pline_mon(mtmp, `${Monnam(mtmp)} draws back as you drop!`);
                return 0;
            }

            /* put mtmp at hero's spot and move hero to <cc.x,.y> */
            newsym(mtmp.mx, mtmp.my); /* finish removal */
            place_monster(mtmp, u.ux, u.uy);
            if (mtmp.wormno) {
                worm_move_mu(mtmp);
                /* tail hasn't grown, so if it now occupies <cc.x,.y>
                   then one of its original spots must be free */
                if (m_at_mu(cc.x, cc.y))
                    enexto_mu(cc, u.ux, u.uy, game.youmonst.data);
            }
            await teleds_mu(cc.x, cc.y, TELEDS_ALLOW_DRAG_MU); /* move hero */
            set_apparxy_mu(mtmp);
            newsym(u.ux, u.uy);

            if (game.youmonst.data.mlet !== M.S_PIERCER)
                return 0; /* lurkers don't attack */

            obj = which_armor_mu(mtmp, WORN_HELMET_MU);
            if (hard_helmet_mu(obj)) {
                await Your(`blow glances off ${s_suffix(mon_nam(mtmp))} ${
                    helm_simple_name(obj)}.`);
            } else {
                if (3 + find_mac_mu(mtmp) <= rnd(20)) {
                    await pline(`${Monnam(mtmp)} is hit by a falling piercer (you)!`);
                    if ((mtmp.mhp -= d(3, 6)) < 1)
                        await killed(mtmp);
                } else
                    await pline(`${Monnam(mtmp)} is almost hit by a falling piercer (you)!`);
            }

        } else {
            /* surface hider */
            if (!v.youseeit) {
                await pline("It tries to move where you are hiding.");
            } else {
                /* Ugly kludge for eggs.  The message is phrased so as
                 * to be directed at the monster, not the player,
                 * which makes "laid by you" wrong.  For the
                 * parallelism to work, we can't rephrase it, so we
                 * zap the "laid by you" momentarily instead.
                 */
                const obj = level_objects_at_mu(u.ux, u.uy)[0] || null;

                if (obj || u.umonnum === M.PM_TRAPPER
                    || (game.youmonst.data.mlet === M.S_EEL
                        && is_pool(u.ux, u.uy))) {
                    let save_spe = 0; /* suppress warning */

                    if (obj) {
                        save_spe = obj.spe;
                        if (obj.otyp === EGG_MU)
                            obj.spe = 0;
                    }
                    /* note that m_monnam() overrides hallucination, which is
                       what we want when message is from mtmp's perspective */
                    if (game.youmonst.data.mlet === M.S_EEL
                        || u.umonnum === M.PM_TRAPPER)
                        await pline(`Wait, ${m_monnam_mu(mtmp)}!  There's a hidden ${
                            pmname_mu(game.youmonst.data, Ugender_mu)} named ${game.plname}!`);
                    else
                        await pline(`Wait, ${m_monnam_mu(mtmp)}!  There's a ${
                            pmname_mu(game.youmonst.data, Ugender_mu)} named ${
                            game.plname} hiding under ${
                            doname(level_objects_at_mu(u.ux, u.uy)[0])}!`);
                    if (obj)
                        obj.spe = save_spe;
                } else
                    impossible_mu("hiding under nothing?");
            }
            newsym(u.ux, u.uy);
        }
        return 0;
    }

    /* hero might be a mimic, concealed via #monster */
    if (game.youmonst.data.mlet === M.S_MIMIC
        && (game.youmonst.m_ap_type || M_AP_NOTHING) !== M_AP_NOTHING
        && !v.range2 && v.foundyou && !u.uswallow) {
        const sticky = sticks(game.youmonst.data);

        if (!canspotmon(mtmp))
            map_invisible(mtmp.mx, mtmp.my);
        if (sticky && !v.youseeit)
            await pline("It gets stuck on you.");
        else /* see note about m_monnam() above */
            await pline(`Wait, ${m_monnam_mu(mtmp)}!  That's a ${
                pmname_mu(game.youmonst.data, Ugender_mu)} named ${game.plname}!`);
        if (sticky)
            set_ustuck(mtmp);
        game.youmonst.m_ap_type = M_AP_NOTHING;
        game.youmonst.mappearance = 0;
        newsym(u.ux, u.uy);
        return 0;
    }

    /* non-mimic hero might be mimicking an object after eating m corpse */
    if (game.youmonst.m_ap_type === M_AP_OBJECT_MU && !v.range2 && v.foundyou
        && !u.uswallow) {
        if (!canspotmon(mtmp))
            map_invisible(mtmp.mx, mtmp.my);
        if (!v.youseeit)
            await pline(`Something ${
                (likes_gold_mu(mtmp.data)
                 && game.youmonst.mappearance === GOLD_PIECE_MU)
                ? "tries to pick you up"
                : "disturbs you"}!`);
        else /* see note about m_monnam() above */
            await pline(`Wait, ${m_monnam_mu(mtmp)}!  That ${
                mimic_obj_name(game.youmonst)} is really ${
                an(pmname_mu(mons[u.umonnum], Ugender_mu))} named ${game.plname}!`);
        if (game.multi < 0) { /* this should always be the case */
            const buf = `You appear to be ${
                Upolyd() ? an(pmname_mu(game.youmonst.data, game.flags.female ? 1 : 0))
                         : "yourself"} again.`;
            await unmul_mu(buf); /* immediately stop mimicking */
        }
        return 0;
    }

    /*  Work out the armor class differential   */
    tmp = AC_VALUE(u.uac) + 10; /* tmp ~= 0 - 20 */
    tmp += mtmp.m_lev;
    if (game.multi < 0)
        tmp += 4;
    if ((Invis() && !perceives(mdat)) || !mtmp.mcansee)
        tmp -= 2;
    if (mtmp.mtrapped)
        tmp -= 2;
    if (tmp <= 0)
        tmp = 1;

    /* make eels visible the moment they hit/miss us */
    if (mdat.mlet === M.S_EEL && mtmp.minvis && cansee(mtmp.mx, mtmp.my))
        throw new Error('mattacku(): eel visibility not ported yet');

    /* when not cancelled and not in current form due to shapechange, many
       demons can summon more demons and were creatures can summon critters;
       also, were creature might change from human to animal or vice versa */
    if (mtmp.cham === NON_PM && !mtmp.mcan && !v.range2
        && (is_demon(mdat) || is_were(mdat))) {
        const already_fleeing = mtmp.mflee !== 0 && !!mtmp.mflee;

        await summonmu(mtmp, v.youseeit);
        /* were-creature might have changed to beast form; if that has
           caused it to become afraid (due to non-human reacting to scroll
           of scare monster or engraved "Elbereth" which was being ignored
           while in human form), don't continue this attack */
        if (mtmp.mflee && !already_fleeing)
            return 0;
        mdat = mtmp.data; /* update cached value in case of were change */
    }

    if (u.uinvulnerable) { /* in the midst of successful prayer */
        /* monsters won't attack you */
        if (mtmp === u.ustuck) {
            await pline_mon(mtmp, `${Monnam(mtmp)} loosens its grip slightly.`);
        } else if (!v.range2) {
            if (v.youseeit || sensemon(mtmp))
                await pline(`${Monnam(mtmp)} starts to attack you, but pulls back.`);
            else
                await You_feel("something move nearby."); /* something */
        }
        return 0;
    }

    /* Unlike defensive stuff, don't let them use item _and_ attack. */
    if (find_offensive(mtmp)) {
        const offended = await use_offensive(mtmp);

        if (offended !== 0)
            return (offended === 1) ? 1 : 0;
    }

    game.skipdrin = false; /* [see mattackm(mhitm.c)] */
    const firstfoundyou = v.foundyou;

    for (i = 0; i < NATTK; i++) {
        sum[i] = M_ATTK_MISS;
        /* counterattack against attack [i-1] might have been fatal */
        if (DEADMONSTER(mtmp))
            return 1;
        if (i > 0) {
            /* recalc in case prior attack moved hero */
            calc_mattacku_vars(mtmp, v);
            /* if hero was found but isn't anymore, avoid wildmiss now */
            if (firstfoundyou && !v.foundyou)
                continue; /* set sum[i] to 'miss' but skip other actions */
            if (!u_at(game.bhitpos.x, game.bhitpos.y))
                continue;
        }
        mon_currwep = null;
        mattk = getmattk(mtmp, game.youmonst, i, sum);
        if ((u.uswallow && mattk.aatyp !== AT_ENGL)
            || (skipnonmagc && mattk.aatyp !== AT_MAGC)
            || (game.skipdrin && mattk.aatyp === AT_TENT
                && mattk.adtyp === AD_DRIN))
            continue;

        switch (mattk.aatyp) {
        case AT_CLAW: /* "hand to hand" attacks */
        case AT_KICK:
        case AT_BITE:
        case AT_STNG:
        case AT_TUCH:
        case AT_BUTT:
        case AT_TENT:
            if (mattk.aatyp === AT_KICK && mtrapped_in_pit(mtmp))
                continue;
            if (!v.range2 && (!mtmp.mw || mtmp.mconf || Conflict()
                              || !touch_petrifies(game.youmonst.data))) {
                if (v.foundyou) {
                    if (tmp > (j = rnd(20 + i))) {
                        if (unsolid(game.youmonst.data)
                            && await failed_grab(mtmp, game.youmonst, mattk))
                            continue;
                        if (mattk.aatyp !== AT_KICK
                            || !thick_skinned(game.youmonst.data))
                            sum[i] = await hitmu(mtmp, mattk);
                    } else
                        await missmu(mtmp, (tmp === j), mattk);
                } else {
                    await wildmiss(mtmp, mattk);
                    /* skip any remaining non-spell attacks */
                    skipnonmagc = true;
                }
            }
            break;

        case AT_HUGS: /* automatic if prev two attacks succeed */
            /* Note: if displaced, prev attacks never succeeded */
            if ((!v.range2 && i >= 2 && sum[i - 1] && sum[i - 2])
                || mtmp === u.ustuck) {
                if (!await failed_grab(mtmp, game.youmonst, mattk))
                    sum[i] = await hitmu(mtmp, mattk);
            }
            break;

        case AT_GAZE: /* can affect you either ranged or not */
            /* Medusa gaze already operated through m_respond in
               dochug(); don't gaze more than once per round. */
            if (mdat !== mons[M.PM_MEDUSA])
                sum[i] = await gazemu(mtmp, mattk);
            break;

        case AT_EXPL: /* automatic hit if next to, and aimed at you */
            if (!v.range2)
                sum[i] = await explmu(mtmp, mattk, v.foundyou);
            break;

        case AT_ENGL:
            if (!v.range2) {
                if (v.foundyou) {
                    if (u.uswallow
                        || (!mtmp.mspec_used && tmp > (j = rnd(20 + i)))) {
                        /* force swallowing monster to be displayed
                           even when hero is moving away */
                        await flush_screen(1);
                        sum[i] = await gulpmu(mtmp, mattk);
                    } else {
                        await missmu(mtmp, (tmp === j), mattk);
                    }
                } else if (digests(mtmp.data)) {
                    await pline_mon(mtmp, `${Monnam(mtmp)} gulps some air!`);
                } else {
                    if (v.youseeit) {
                        await pline_mon(mtmp, `${Monnam(mtmp)} lunges forward and recoils!`);
                    } else {
                        /* if (is_whirly()) Soundeffect(se_rushing_wind_noise, 60); */
                        await You_hear(`a ${is_whirly(mtmp.data) ? "rushing noise"
                                                                 : "splat"} nearby.`);
                    }
                }
            }
            break;

        case AT_BREA:
            if (v.range2)
                sum[i] = await breamu(mtmp, mattk);
            /* Note: breamu takes care of displacement */
            break;
        case AT_SPIT:
            if (v.range2)
                sum[i] = await spitmu(mtmp, mattk);
            /* Note: spitmu takes care of displacement */
            break;
        case AT_WEAP:
            if (v.range2) {
                if (!Is_rogue_level(u.uz))
                    await thrwmu(mtmp);
            } else {
                let hittmp = 0;

                /* Rare but not impossible.  Normally the monster
                 * wields when 2 spaces away, but it can be
                 * teleported or whatever....
                 */
                if (mtmp.weapon_check === NEED_WEAPON || !mtmp.mw) {
                    mtmp.weapon_check = NEED_HTH_WEAPON;
                    /* mon_wield_item resets weapon_check as appropriate */
                    if (await mon_wield_item(mtmp) !== 0)
                        break;
                }
                if (v.foundyou) {
                    mon_currwep = mtmp.mw || null; /* MON_WEP(mtmp) */
                    if (mon_currwep) {
                        const bash = (is_pole(mon_currwep)
                                      && !is_art(mon_currwep, ART_SNICKERSNEE)
                                      && m_next2u(mtmp));

                        hittmp = hitval(mon_currwep, game.youmonst);
                        tmp += hittmp;
                        await mswings(mtmp, mon_currwep, bash);
                    }
                    if (tmp > (j = game.mhitu_dieroll = rnd(20 + i)))
                        sum[i] = await hitmu(mtmp, mattk);
                    else
                        await missmu(mtmp, (tmp === j), mattk);
                    /* KMH -- Don't accumulate to-hit bonuses */
                    if (mon_currwep)
                        tmp -= hittmp;
                } else {
                    await wildmiss(mtmp, mattk);
                    /* skip any remaining non-spell attacks */
                    skipnonmagc = true;
                }
            }
            break;
        case AT_MAGC:
            if (v.range2)
                sum[i] = await buzzmu(mtmp, mattk);
            else
                sum[i] = await castmu(mtmp, mattk, true, v.foundyou);
            break;

        default: /* no attack */
            break;
        }
        if (game.disp_botl)
            bot();
        /* give player a chance of waking up before dying -kaa */
        if (sum[i] === M_ATTK_HIT) { /* successful attack */
            if (u.usleep && u.usleep < game.moves && !rn2(10)) {
                game.multi = -1;
                game.nomovemsg = 'The combat suddenly awakens you.';
            }
        }
        if ((sum[i] & M_ATTK_AGR_DIED))
            return 1; /* attacker dead */
        if ((sum[i] & M_ATTK_AGR_DONE))
            break; /* attacker teleported, no more attacks */
        /* sum[i] == 0: unsuccessful attack */
    }
    return 0;
}


// C ref: mhitu.c magic_negation()
/* armor that sufficiently covers the body might be able to block magic */
export function magic_negation(mon) {
    const is_you = (mon === game.youmonst);
    let via_amul = false;
    let mc = 0;
    let gotprot = is_you ? !!game.u.uprops[PROTECTION].extrinsic
                         /* high priests have innate protection */
                         : (mon.data === mons[M.PM_HIGH_CLERIC]);

    /* C walks invent/minvent via nobj; JS minvent is an array, oldest first */
    const chain = [];
    if (is_you)
        for (let o = game.invent; o; o = o.nobj) chain.push(o);
    else
        chain.push(...(mon.minvent || []).slice().reverse());
    for (const o of chain) {
        /* a_can field is only applicable for armor (which must be worn) */
        if ((o.owornmask & W_ARMOR) !== 0) {
            const armpro = objects[o.otyp].a_can;
            if (armpro > mc)
                mc = armpro;
        } else if ((o.owornmask & W_AMUL) !== 0) {
            via_amul = (o.otyp === AMULET_OF_GUARDING);
        }
        /* if we've already confirmed Protection, skip additional checks */
        if (is_you || gotprot)
            continue;

        /* omit W_SWAPWEP+W_QUIVER; W_ART+W_ARTI handled by protects() */
        let wearmask = W_ARMOR | W_ACCESSORY_MU;
        if (o.oclass === WEAPON_CLASS_MU || is_weptool_mu(o))
            wearmask |= W_WEP_MU;
        if (protects_mu(o, ((o.owornmask & wearmask) !== 0) ? true : false))
            gotprot = true;
    }

    if (gotprot) {
        /* extrinsic Protection increases mc by 1 (2 for amulet of guarding);
           multiple sources don't provide multiple increments */
        mc += via_amul ? 2 : 1;
        if (mc > 3)
            mc = 3;
    } else if (mc < 1) {
        /* intrinsic Protection is weaker (play balance; obtaining divine
           protection is too easy); it confers minimum mc 1 instead of 0 */
        if ((is_you && ((game.u.uprops[PROTECTION].intrinsic
                         && game.u.ublessed > 0) || game.u.uspellprot))
            /* aligned priests and angels have innate intrinsic Protection */
            || (mon.data === mons[M.PM_ALIGNED_CLERIC]
                || (mon.data.mflags2 & M.M2_MINION) !== 0))
            mc = 1;
    }
    return mc;
}

// C ref: mhitu.c hitmu()
/*
 * hitmu: monster hits you
 * returns MM_ flags
 */
async function hitmu(mtmp, mattk) {
    const u = game.u;
    const mdat = mtmp.data;
    const olduasmon = game.youmonst.data;
    let res;
    const mhm = {
        hitflags: M_ATTK_MISS,
        permdmg: 0,
        specialdmg: 0,
        done: false,
        damage: 0,
    };

    if (!canspotmon(mtmp))
        map_invisible(mtmp.mx, mtmp.my);

    /*  If the monster is undetected & hits you, you should know where
     *  the attack came from.
     */
    if (mtmp.mundetected && (hides_under(mdat) || mdat.mlet === M.S_EEL)) {
        mtmp.mundetected = 0;
        const dm = game.u.uprops[DETECT_MONSTERS];
        if (!tp_sensemon(mtmp)
            && !(dm.intrinsic || dm.extrinsic)) { /* !Detect_monsters */
            let obj;
            let what;
            let Amonbuf;

            if ((obj = vobj_at(mtmp.mx, mtmp.my)) != null) {
                if (Blind() && !obj.dknown)
                    what = "something";
                else if (is_pool(mtmp.mx, mtmp.my) && !Underwater())
                    what = "the water";
                else
                    what = doname(obj);

                Amonbuf = Amonnam(mtmp);
                /* mtmp might be invisible with hero unable to see same */
                if (Amonbuf === "It") /* note: not strcmpi() */
                    Amonbuf = "Something";
                await pline(`${Amonbuf} was hidden under ${what}!`);
            }
            newsym(mtmp.mx, mtmp.my);
        }
    }

    /*  First determine the base damage done */
    mhm.damage = d(mattk.damn, mattk.damd);
    if ((is_undead(mdat) || is_vampshifter(mtmp)) && midnight())
        mhm.damage += d(mattk.damn, mattk.damd); /* extra dmg */

    await mhitm_adtyping(mtmp, mattk, game.youmonst, mhm);

    await mhitm_knockback(mtmp, game.youmonst, mattk, mhm, !!mtmp.mw);

    if (mhm.done)
        return mhm.hitflags;

    if ((Upolyd() ? u.mh : u.uhp) < 1) {
        /* already dead? call rehumanize() or done_in_by() as appropriate */
        await mdamageu(mtmp, 1);
        mhm.damage = 0;
    }

    /*  Negative armor class reduces damage done instead of fully protecting
     *  against hits.
     */
    if (mhm.damage && u.uac < 0) {
        mhm.damage -= rnd(-u.uac);
        if (mhm.damage < 1)
            mhm.damage = 1;
    }

    if (mhm.damage > 0) {
        /* [Half_physical_damage isn't applied to mhm.permdmg] */
        if (Half_physical_damage())
            mhm.damage = Math.trunc((mhm.damage + 1) / 2);
        /* Mitre of Holiness: is_quest_artifact() isn't ported yet */

        if (mhm.permdmg) /* Death's life force drain */
            throw new Error('hitmu(): permanent damage (Death) not ported yet');

        await mdamageu(mtmp, mhm.damage);
    }

    if (mhm.damage)
        res = await passiveum(olduasmon, mtmp, mattk);
    else
        res = M_ATTK_HIT;
    await stop_occupation();
    return res;
}

// C ref: hack.c showdamage()
async function showdamage(dmg) {
    if (!game.iflags?.showdamage || !dmg)
        return;

    await pline(`[HP ${-dmg}, ${Upolyd() ? game.u.mh : game.u.uhp} left]`);
}

// C ref: mhitu.c gazemu()
/* monster gazes at you */
export async function gazemu(mtmp, mattk) {
    const reactions = [
        "confused",              /* [0] */
        "stunned",               /* [1] */
        "puzzled",   "dazzled",  /* [2,3] */
        "irritated", "inflamed", /* [4,5] */
        "tired",                 /* [6] */
        "dulled",                /* [7] */
    ];
    const u = game.u;
    let react = -1;
    let cancelled = !!mtmp.mcan, already = false;
    const mcanseeu = (canseemon(mtmp) && couldsee_mh(mtmp.mx, mtmp.my)
                      && !!mtmp.mcansee);

    if (m_seenres_mh(mtmp, cvt_adtyp_to_mseenres_mh(mattk.adtyp)))
        return M_ATTK_MISS;

    const is_medusa = (mtmp.data === mons[M.PM_MEDUSA]);
    const reflectable = (Reflecting() && couldsee_mh(mtmp.mx, mtmp.my)
                         && is_medusa);
    /* assumes that hero has to see monster's gaze in order to be
       affected, rather than monster just having to look at hero;
       Unaware:  asleep or unconscious => not blind but won't see;
       when hallucinating, hero's brain doesn't register what
       it's seeing correctly so the gaze is usually ineffective
       [this could be taken a lot farther and select a gaze effect
       appropriate to what's currently being displayed, giving
       ordinary monsters a gaze attack when hero thinks he or she
       is facing a gazing creature, but let's not go that far...] */
    if ((Hallucination() && rn2(4)) || (Unaware_mh() && !reflectable))
        cancelled = true;

    switch (mattk.adtyp) {
    case M.AD_STON:
        /* note: Medusa is the only monster with stoning gaze, so
           'is_medusa' will always be True here */
        if (cancelled || !mtmp.mcansee) {
            if (!canseemon(mtmp))
                break; /* silently */
            if (Unaware_mh()) { /* can't see attacker even though not blind */
                react = is_medusa ? 4 : 2; /* irritated or puzzled */
                break;
            }
            if (is_medusa && Hallucination() && !rn2(3))
                await pline("Someone seems overdue for a serpent cut.");
            else
                await pline_mon(mtmp, `${Monnam(mtmp)} ${
                    (is_medusa && mtmp.mcan && !react)
                        ? "doesn't look all that ugly"
                        : "gazes ineffectually"}.`);
            break;
        }
        if (reflectable) {
            /* hero has line of sight to Medusa and she's not blind */
            const useeit = canseemon(mtmp);

            if (useeit)
                await ureflects("%s gaze is reflected by your %s.",
                                s_suffix(Monnam(mtmp)));
            if (await mon_reflects_mu(mtmp, !useeit ? null
                                  : "The gaze is reflected away by %s %s!"))
                break;
            if (!m_canseeu(mtmp)) { /* probably you're invisible */
                if (useeit)
                    await pline(`${Monnam(mtmp)} doesn't seem to notice that ${
                        mhis(mtmp)} gaze was reflected.`);
                break;
            }
            if (useeit)
                await pline_mon(mtmp, `${Monnam(mtmp)} is turned to stone!`);
            game.stoned = true;
            await killed(mtmp);

            if (!DEADMONSTER(mtmp))
                break;
            return M_ATTK_AGR_DIED;
        }
        if (canseemon(mtmp) && couldsee_mh(mtmp.mx, mtmp.my)
            && !Stone_resistance() && !Unaware_mh()) {
            await You(`meet ${s_suffix(mon_nam(mtmp))} gaze.`);
            await stop_occupation();
            if (poly_when_stoned_pu(game.youmonst.data)
                && (await polymon(M.PM_STONE_GOLEM)))
                break;
            await urgent_pline("You turn to stone...");
            killer().format = KILLED_BY;
            killer().name = pmname_mu(mtmp.data, Mgender(mtmp));
            await done(STONING);
        }
        break;
    case M.AD_CONF:
        if (mcanseeu && !mtmp.mspec_used && rn2(5)) {
            if (cancelled) {
                react = 0; /* "confused" */
                already = !!mtmp.mconf;
            } else {
                const conf = d(3, 4);

                mtmp.mspec_used = (mtmp.mspec_used || 0) + (conf + rn2(6));
                if (!(u.uprops[CONFUSION_MH].intrinsic)) /* !Confusion */
                    await pline_mon(mtmp, `${s_suffix(Monnam(mtmp))} gaze confuses you!`);
                else
                    await pline("You are getting more and more confused."); /* You() */
                await make_confused_mh((u.uprops[CONFUSION_MH].intrinsic || 0) + conf,
                                       false);
                await stop_occupation();
            }
        }
        break;
    case M.AD_STUN:
        if (mcanseeu && !mtmp.mspec_used && rn2(5)) {
            if (cancelled) {
                react = 1; /* "stunned" */
                already = !!mtmp.mstun;
            } else {
                const stun = d(2, 6);

                mtmp.mspec_used = (mtmp.mspec_used || 0) + (stun + rn2(6));
                await pline_mon(mtmp, `${Monnam(mtmp)} stares piercingly at you!`);
                await make_stunned_mh(((u.uprops[STUNNED_MH].intrinsic || 0) & TIMEOUT_MH)
                                      + stun, true);
                await stop_occupation();
            }
        }
        break;
    case M.AD_BLND:
        if (canseemon(mtmp) && !resists_blnd(game.youmonst)
            && mdistu(mtmp) <= BOLT_LIM_MH * BOLT_LIM_MH) {
            if (cancelled) {
                react = rn1(2, 2); /* "puzzled" || "dazzled" */
                already = !mtmp.mcansee;
                /* Archons gaze every round; we don't want cancelled ones
                   giving the "seems puzzled/dazzled" message that often */
                if (mtmp.mcan && mtmp.data === mons[M.PM_ARCHON] && rn2(5))
                    react = -1;
            } else {
                const blnd = d(mattk.damn, mattk.damd);

                await pline(`You are blinded by ${s_suffix(mon_nam(mtmp))} radiance!`); /* You() */
                await make_blinded(blnd, false);
                await stop_occupation();
                /* not blind at this point implies you're wearing
                   the Eyes of the Overworld; make them block this
                   particular stun attack too */
                if (!Blind()) {
                    await pline("Your vision quickly clears."); /* Your1(vision_clears) */
                } else {
                    const oldstun = ((u.uprops[STUNNED_MH].intrinsic || 0) & TIMEOUT_MH),
                          newstun = rnd(3);

                    /* we don't want to increment stun duration every time
                       or sighted hero will become incapacitated */
                    await make_stunned_mh(Math.max(oldstun, newstun), true);
                }
            }
        }
        break;
    case M.AD_FIRE:
        if (mcanseeu && !mtmp.mspec_used && rn2(5)) {
            if (cancelled) {
                react = rn1(2, 4); /* "irritated" || "inflamed" */
            } else {
                let dmg = d(2, 6);
                const orig_dmg = dmg, lev = mtmp.m_lev;

                await pline_mon(mtmp, `${Monnam(mtmp)} attacks you with a fiery gaze!`);
                await stop_occupation();
                if (Fire_resistance()) {
                    await shieldeff_mu(game.u.ux, game.u.uy);
                    await pline("The fire doesn't feel hot!"); /* pline_The() */
                    monstseesu(M_SEEN_FIRE);
                    await ugolemeffects(M.AD_FIRE, d(12, 6));
                    dmg = 0;
                } else {
                    monstunseesu(M_SEEN_FIRE);
                }
                await burn_away_slime();
                if (lev > rn2(20))
                    await burnarmor_mh(game.youmonst);
                if (lev > rn2(20)) {
                    await destroy_items_mh(game.youmonst, M.AD_FIRE, orig_dmg);
                    await ignite_items_mh(game.invent);
                }
                if (dmg)
                    await mdamageu(mtmp, dmg);
            }
        }
        break;
    default:
        /* AD_SLEE and AD_SLOW gazes are #ifdef PM_BEHOLDER */
        throw new Error(`gazemu(): gaze attack ${mattk.adtyp} not ported yet`);
    }
    if (react >= 0) {
        if (Hallucination() && rn2(3))
            react = rn2(reactions.length);
        /* cancelled/hallucinatory feedback; monster might look "confused",
           "stunned",&c but we don't actually set corresponding attribute */
        await pline_mon(mtmp, `${Monnam(mtmp)} looks ${!rn2(3) ? "" : already ? "quite "
                    : (!rn2(2) ? "a bit " : "somewhat ")}${reactions[react]}.`);
    }
    return M_ATTK_MISS;
}

// C ref: mhitu.c mdamageu()
/* mtmp hits you for n points damage */
export async function mdamageu(mtmp, n) {
    const u = game.u;
    if (n < 0)
        n = 0; /* impossible("mdamageu for negative damage?") */

    game.disp_botl = true;
    if (Upolyd()) {
        u.mh -= n;
        await showdamage(n);
        /* caller might have reduced mhmax before calling mdamageu() */
        if (u.mh > u.mhmax)
            u.mh = u.mhmax;
        if (u.mh < 1)
            await rehumanize();
    } else {
        u.uhp -= n;
        await showdamage(n);
        /* caller might have reduced uhpmax before calling mdamageu() */
        if (u.uhp > u.uhpmax)
            u.uhp = u.uhpmax;
        if (u.uhp < 1)
            await done_in_by(mtmp, DIED);
    }
}

// C ref: mhitu.c could_seduce()
/* returns 0 if seduction impossible,
 *         1 if fine,
 *         2 if wrong gender for nymph
 */
export function could_seduce(magr, mdef, mattk) {
    let pagr;
    let agrinvis, defperc;
    let genagr, gendef;
    let adtyp;

    if (is_animal(magr.data))
        return 0;
    if (magr === game.youmonst) {
        pagr = game.youmonst.data;
        agrinvis = Invis();
        genagr = poly_gender();
    } else {
        pagr = magr.data;
        agrinvis = magr.minvis;
        genagr = gender(magr);
    }
    adtyp = mattk ? mattk.adtyp
            : dmgtype(pagr, AD_SSEX) ? AD_SSEX
              : dmgtype(pagr, AD_SEDU) ? AD_SEDU
                : AD_PHYS;
    /* SYSOPT_SEDUCE is on in the recorded games */

    /* nymphs have two attacks, one for steal-item damage and the other
       for seduction, both pass the could_seduce() test;
       incubi/succubi have three attacks, their claw attacks for damage
       don't pass the test */
    if ((pagr.mlet !== M.S_NYMPH && pagr !== mons[M.PM_AMOROUS_DEMON])
        || (adtyp !== AD_SEDU && adtyp !== AD_SSEX && adtyp !== AD_SITM))
        return 0;

    if (mdef === game.youmonst) {
        defperc = See_invisible();
        gendef = poly_gender();
    } else {
        defperc = perceives(mdef.data);
        gendef = gender(mdef);
    }
    if (agrinvis && !defperc && adtyp === AD_SEDU)
        return 0;

    return (genagr === 1 - gendef) ? 1 : (pagr.mlet === M.S_NYMPH) ? 2 : 0;
}

/* C ref: mondata.h enfolds() */
export function enfolds(ptr) {
    return dmgtype_fromattack(ptr, M.AD_WRAP, AT_ENGL) !== null; /* 't' */
}

// C ref: mhitm.c failed_grab()
/* unsolid or long worm tail: grab attempt passes through or fails to hold */
export async function failed_grab(magr, mdef, mattk) {
    if ((unsolid(mdef.data) || game.notonhead)
        /* hug attack: most holders (owlbear, python, pit fiend, &c);
           wrap damage: eel grabbing, trapper/lurker-above engulfing;
           stick-to damage: mimic, lichen;
           digestion damage: purple worm swallowing */
        && (mattk.aatyp === AT_HUGS || mattk.adtyp === M.AD_WRAP
            || mattk.adtyp === AD_STCK || mattk.adtyp === M.AD_DGST)) {
        if ((game.mhitm_vis && canspotmon(mdef)) /* mon-vs-mon */
            || magr === game.youmonst || mdef === game.youmonst) {
            const tailmiss = !!game.notonhead;
            const verb = (mattk.adtyp === M.AD_DGST) ? "gulp"
                         : (mattk.adtyp === AD_STCK) ? "adhere"
                           : "grab";
            const magrnam = (magr === game.youmonst) ? "Your"
                                                     : s_suffix(Monnam(magr));
            let mdefnam;

            if (!tailmiss) {
                mdefnam = (mdef === game.youmonst) ? "you" : mon_nam(mdef);
            } else {
                /* hero poly'd into long worm can't grow tail
                   so no 'youmonst' handling is needed here */
                mdefnam = `${s_suffix(some_mon_nam_fg(mdef))} tail`;
            }
            /* unsolid grab misses are actually somewhat iffy--how come
               ordinary attacks don't also pass right through? */
            await pline(`${magrnam} ${verb} attempt ${
                !tailmiss ? "passes right through" : "fails to hold"} ${mdefnam}!`);
        }
        return true;
    }
    return false;
}

// C ref: mhitm.c engulf_target()
/* return True if magr is allowed to swallow mdef, False otherwise */
export function engulf_target(magr, mdef) {
    const u = game.u;
    let lev;
    let ax, ay, dx, dy;
    const uatk = (magr === game.youmonst),
          udef = (mdef === game.youmonst);

    /* can't swallow something that's too big */
    if (mdef.data.msize >= M.MZ_HUGE
        || (magr.data.msize < mdef.data.msize && !is_whirly(magr.data)))
        return false;

    /* can't (move to) swallow if trapped. TODO: could do some? */
    /* C reads mtrapped on both sides, gy.youmonst's included (never set,
       so the hero side is always 0); u.utrap isn't consulted */
    if (mdef.mtrapped || magr.mtrapped)
        return false;

    /* if attacker is phasing in solid rock and defender can't move there,
       or vice versa, don't allow engulf to succeed */
    dx = udef ? u.ux : mdef.mx;
    dy = udef ? u.uy : mdef.my;
    lev = game.level.at(dx, dy);
    if (!(udef ? Passes_walls() : passes_walls(mdef.data))
        && (IS_OBSTRUCTED(lev.typ) || closed_door(dx, dy) || IS_TREE(lev.typ)
            /* not passes_bars(); engulfer isn't squeezing through */
            || (lev.typ === IRONBARS && !is_whirly(magr.data))))
        return false;
    ax = uatk ? u.ux : magr.mx;
    ay = uatk ? u.uy : magr.my;
    lev = game.level.at(ax, ay);
    if (!(uatk ? Passes_walls() : passes_walls(magr.data))
        && (IS_OBSTRUCTED(lev.typ) || closed_door(ax, ay) || IS_TREE(lev.typ)
            || (lev.typ === IRONBARS && !is_whirly(mdef.data))))
        return false;

    return true;
}

// C ref: mon.c unstuck()
export async function unstuck(mtmp) {
    const u = game.u;
    if (u.ustuck === mtmp) {
        const ptr = mtmp.data;
        const swallowed = u.uswallow;

        /* do this first so that docrt()'s botl update is accurate;
           clears u.uswallow as well as setting u.ustuck to Null */
        set_ustuck(null);

        if (swallowed) {
            game.mswallower = null;
            u.ux = mtmp.mx;
            u.uy = mtmp.my;
            if (game.uball && game.uchain.where !== 'OBJ_FLOOR') /* Punished */
                await placebc();
            game.vision_full_recalc = 1;
            await docrt();
        }

        /* prevent holder/engulfer from immediately re-holding/re-engulfing
           [note: this call to unstuck() might be because u.ustuck has just
           changed shape and doesn't have a holding attack any more, hence
           don't set mspec_used unconditionally] */
        if (!mtmp.mspec_used && (dmgtype(ptr, AD_STCK)
                                 || attacktype(ptr, AT_ENGL)
                                 || attacktype(ptr, AT_HUGS)))
            mtmp.mspec_used = rnd(2);
    }
}

// C ref: mhitu.c expels()
export async function expels(
    mtmp,
    mdat, /* if mtmp is polymorphed, mdat != mtmp->data */
    message) {
    const u = game.u;
    game.disp_botl = true;
    if (message) {
        if (digests(mdat)) {
            await pline("You get regurgitated!"); /* You() */
        } else if (enfolds(mdat)) {
            await pline_mon(mtmp, `${Monnam(mtmp)} unfolds and you are released!`);
        } else {
            let blast = '';
            const attk = attacktype_fordmg(mdat, AT_ENGL, M.AD_ANY);

            if (!attk) {
                /* impossible("Swallower has no engulfing attack?") */
            } else {
                if (is_whirly(mdat)) {
                    switch (attk.adtyp) {
                    case M.AD_ELEC:
                        blast = " in a shower of sparks";
                        break;
                    case AD_COLD:
                        blast = " in a blast of frost";
                        break;
                    }
                } else {
                    blast = " with a squelch";
                }
                await pline(`You get expelled from ${mon_nam(mtmp)}${blast}!`); /* You() */
            }
        }
    }
    await unstuck(mtmp); /* ball&chain returned in unstuck() */
    await mnexto(mtmp, RLOC_NOMSG);
    newsym(u.ux, u.uy);
    /* to cover for a case where mtmp is not in a next square */
    if (Math.abs(mtmp.mx - u.ux) > 1 || Math.abs(mtmp.my - u.uy) > 1) /* um_dist(,,1) */
        await pline("Brrooaa...  You land hard at some distance.");
    await spoteffects(true);
}

// C ref: mhitu.c gulpmu()
/* monster swallows you, or damage if already swallowed (u.uswallow != 0) */
// C ref: mhitu.c gulp_blnd_check()
/* An interface for use when taking a blindfold off, for example,
 * to see if an engulfing attack should immediately take affect, like
 * a passive attack. TRUE if engulfing blindness occurred */
export async function gulp_blnd_check() {
    const u = game.u;
    let mattk;

    if (!u.uprops[BLINDED].intrinsic /* !Blinded */ && u.uswallow
        && (mattk = attacktype_fordmg(u.ustuck.data, AT_ENGL, M.AD_BLND))
        && can_blnd(u.ustuck, game.youmonst, mattk.aatyp, null)) {
        ++u.uswldtim; /* compensate for gulpmu change */
        /* (void) */ await gulpmu(u.ustuck, mattk);
        return true;
    }
    return false;
}

// C ref: mhitu.c gulpmu()
async function gulpmu(mtmp, mattk) {
    const u = game.u;
    const t = t_at(u.ux, u.uy);
    let tmp = d(mattk.damn, mattk.damd);
    let tim_tmp;
    let i;
    let physical_damage = false;

    if (!u.uswallow) { /* swallows you */
        const omx = mtmp.mx, omy = mtmp.my;

        if (!engulf_target(mtmp, game.youmonst))
            return M_ATTK_MISS;
        if ((t && is_pit(t.ttyp)) && sobj_at(BOULDER, u.ux, u.uy))
            return M_ATTK_MISS;
        if (await failed_grab(mtmp, game.youmonst, mattk))
            return M_ATTK_MISS;

        if (game.uball) /* Punished */
            unplacebc(); /* ball&chain go away */
        /* remove_monster(omx, omy) */
        mtmp.mtrapped = 0; /* no longer on old trap */
        place_monster(mtmp, u.ux, u.uy);
        set_ustuck(mtmp);
        newsym(mtmp.mx, mtmp.my);
        /* 5.0: dismount for all engulfers, not just for purple worms */
        if (u.usteed) {
            const buf = mon_nam(u.usteed);

            await urgent_pline(`${Some_Monnam_mu(mtmp)} ${
                /* 't', purple 'w' */
                is_animal(mtmp.data) ? "lunges"
                  /* 'v', air 'E' */
                  : is_whirly(mtmp.data) ? "whirls"
                    /* none (some 'v', already whirling) */
                    : unsolid(mtmp.data) ? "flows"
                      /* ochre 'j', Juiblex */
                      : amorphous_mu(mtmp.data) ? "oozes"
                        /* none (all AT_ENGL are already covered) */
                        : "surges"} forward and plucks you off ${buf}!`);
            await dismount_steed_mu(DISMOUNT_ENGULFED_MU);
        } else {
            await urgent_pline(`${Monnam(mtmp)} ${
                digests(mtmp.data) ? "swallows you whole"
                : enfolds(mtmp.data) ? "folds itself around you"
                  : "engulfs you"}!`);
        }
        await stop_occupation();
        reset_occupations(); /* behave as if you had moved */

        if (u.utrap) {
            await pline(`You are released from the ${
                (u.utraptype === TT_WEB) ? "web" : "trap"}!`); /* You() */
            await reset_utrap(false);
        }

        i = number_leashed();
        if (i > 0) {
            const s = (i > 1) ? "leashes" : "leash";

            await pline_The(`${s} ${vtense(s, "snap")} loose.`);
            unleash_all();
        }

        if (touch_petrifies(game.youmonst.data) && !resists_ston(mtmp)) {
            /* put the attacker back where it started;
               the resulting statue will end up there
               [note: if poly'd hero could ride or non-poly'd hero could
               acquire touch_petrifies() capability somehow, this code
               would need to deal with possibility of steed having taken
               engulfer's previous spot when hero was forcibly dismounted] */
            /* remove_monster(mtmp->mx, mtmp->my) */ /* u.ux,u.uy */
            place_monster(mtmp, omx, omy);
            await minstapetrify(mtmp, true);
            /* normally unstuck() would do this, but we're not
               fully swallowed yet so that won't work here */
            if (game.uball) /* Punished */
                await placebc();
            set_ustuck(null);
            return (!(mtmp.mhp < 1)) ? M_ATTK_MISS : M_ATTK_AGR_DIED;
        }
        await tty_display_nhwindow(game.WIN_MESSAGE, false);
        vision_recalc(2); /* hero can't see anything */
        u.uswallow = 1;
        /* for digestion, shorter time is more dangerous;
           for other swallowings, longer time means more
           chances for the swallower to attack */
        if (mattk.adtyp === M.AD_DGST) {
            /* having good armor & high constitution makes
               it take longer for you to be digested, but
               you'll end up trapped inside for longer too */
            tim_tmp = ACURR(A_CON) + 10 - u.uac + rn2(20);
            if (tim_tmp < 0)
                tim_tmp = 0;
            tim_tmp = Math.trunc(tim_tmp / mtmp.m_lev);
            tim_tmp += 3;
        } else {
            /* higher level attacker takes longer to eject hero */
            tim_tmp = rnd(mtmp.m_lev + Math.trunc(10 / 2));
        }
        /* u.uswldtim always set > 1 */
        u.uswldtim = (tim_tmp < 2) ? 2 : tim_tmp;
        await swallowed(1); /* update the map display, shows hero swallowed */
        if (!flaming(mtmp.data)) {
            let otmp2, nextobj;
            for (otmp2 = game.invent; otmp2; otmp2 = nextobj) {
                nextobj = otmp2.nobj;
                /* (void) */ await snuff_lit(otmp2);
            }
        }
    }

    if (mtmp !== u.ustuck)
        return M_ATTK_MISS;
    if (game.uball) { /* Punished */
        /* ball&chain are in limbo while swallowed; update their internal
           location to be at swallower's spot */
        if (game.uchain.where === 'OBJ_FREE')
            game.uchain.ox = mtmp.mx, game.uchain.oy = mtmp.my;
        if (game.uball.where === 'OBJ_FREE')
            game.uball.ox = mtmp.mx, game.uball.oy = mtmp.my;
    }
    if (u.uswldtim > 0)
        u.uswldtim -= 1;

    switch (mattk.adtyp) {
    case M.AD_DGST:
        physical_damage = true;
        if (Slow_digestion()) {
            /* Messages are handled below */
            u.uswldtim = 0;
            tmp = 0;
        } else if (u.uswldtim === 0) {
            await pline(`${Monnam(mtmp)} totally digests you!`);
            tmp = u.uhp;
            if (Half_physical_damage())
                tmp *= 2; /* sorry */
        } else {
            await pline(`${Monnam(mtmp)}${
                (u.uswldtim === 2) ? " thoroughly"
                : (u.uswldtim === 1) ? " utterly" : ""} digests you!`);
            await exercise(A_STR, false);
        }
        break;
    case AD_PHYS:
        physical_damage = true;
        if (mtmp.data === mons[M.PM_FOG_CLOUD]) {
            const ydat = game.youmonst.data;
            const flamingy = (ydat === mons[M.PM_FIRE_VORTEX] || ydat === mons[M.PM_FLAMING_SPHERE]
                              || ydat === mons[M.PM_FIRE_ELEMENTAL] || ydat === mons[M.PM_SALAMANDER]);
            const Breathless = (HMagical_breathing() || EMagical_breathing())
                               || (ydat.mflags1 & M.M1_BREATHLESS) !== 0;
            const Amphibious = (HMagical_breathing() || EMagical_breathing())
                               || (ydat.mflags1 & M.M1_AMPHIBIOUS) !== 0;
            await pline(`You are laden with moisture and ${
                flamingy ? "are smoldering out!"
                : Breathless ? "find it mildly uncomfortable."
                  : (ydat.mflags1 & M.M1_AMPHIBIOUS) !== 0 ? "feel comforted."
                    : "can barely breathe!"}`); /* You() */
            if ((Amphibious || Breathless) && !flamingy)
                tmp = 0;
        } else {
            await pline(`You are ${enfolds(mtmp.data) ? "being squashed"
                                                       : "pummeled with debris"}!`); /* You() */
            await exercise(A_STR, false);
        }
        break;
    case AD_ACID:
        if (Acid_resistance()) {
            await pline("You are covered with a seemingly harmless goo."); /* You() */
            /* NB: the monst[un]seesu calls in gulpmu are no-ops since the
               hero must be currently swallowed for the attack to hit... */
            monstseesu(M_SEEN_ACID);
            tmp = 0;
        } else {
            if (Hallucination())
                await pline("Ouch!  You've been slimed!");
            else
                await pline("You are covered in slime!  It burns!"); /* You() */
            await exercise(A_STR, false);
            monstunseesu(M_SEEN_ACID);
        }
        break;
    case M.AD_BLND:
        if (can_blnd(mtmp, game.youmonst, mattk.aatyp, null)) {
            if (!Blind()) {
                const was_blinded = game.u.uprops[BLINDED].intrinsic; /* Blinded */
                if (!was_blinded)
                    await pline("You can't see in here!"); /* You_cant() */
                await make_blinded(tmp, false);
                if (!was_blinded && !Blind())
                    await pline("Your vision quickly clears."); /* Your1(vision_clears) */
            } else
                /* keep him blind until disgorged */
                game.u.uprops[BLINDED].intrinsic += 1; /* incr_itimeout(&HBlinded, 1L) */
        }
        tmp = 0;
        break;
    case M.AD_ELEC:
        if (!mtmp.mcan && rn2(2)) {
            await pline("The air around you crackles with electricity."); /* pline_The() */
            if (Shock_resistance()) {
                await shieldeff_mu(game.u.ux, game.u.uy);
                await You("seem unhurt.");
                monstseesu(M_SEEN_ELEC);
                await ugolemeffects(M.AD_ELEC, tmp);
                tmp = 0;
            } else {
                monstunseesu(M_SEEN_ELEC);
            }
        } else
            tmp = 0;
        break;
    case AD_COLD:
        if (!mtmp.mcan && rn2(2)) {
            if (Cold_resistance()) {
                await shieldeff_mu(game.u.ux, game.u.uy);
                await You_feel("mildly chilly.");
                monstseesu(M_SEEN_COLD);
                await ugolemeffects(AD_COLD, tmp);
                tmp = 0;
            } else {
                await pline("You are freezing to death!"); /* You() */
                monstunseesu(M_SEEN_COLD);
            }
        } else
            tmp = 0;
        break;
    case M.AD_FIRE:
        if (!mtmp.mcan && rn2(2)) {
            if (Fire_resistance()) {
                await shieldeff_mu(game.u.ux, game.u.uy);
                await You_feel("mildly hot.");
                monstseesu(M_SEEN_FIRE);
                await ugolemeffects(M.AD_FIRE, tmp);
                tmp = 0;
            } else {
                await pline("You are burning to a crisp!"); /* You() */
                monstunseesu(M_SEEN_FIRE);
            }
            await burn_away_slime();
        } else
            tmp = 0;
        break;
    case AD_DISE:
        if (!await diseasemu(mtmp.data))
            tmp = 0;
        break;
    case AD_DREN:
        /* AC magic cancellation doesn't help when engulfed */
        if (!mtmp.mcan && rn2(4)) /* 75% chance */
            await drain_en(tmp, false);
        tmp = 0;
        break;
    default:
        physical_damage = true;
        tmp = 0;
        break;
    }

    if (physical_damage) {
        /* same damage reduction for AC as in hitmu */
        if (u.uac < 0)
            tmp -= rnd(-u.uac);
        if (tmp < 0)
            tmp = 1;
        tmp = Maybe_Half_Phys(tmp);
    }

    game.mswallower = mtmp; /* match gulpmm() */
    await mdamageu(mtmp, tmp);
    game.mswallower = null;

    if (tmp)
        await stop_occupation();

    if (!u.uswallow) {
        ; /* life-saving has already expelled swallowed hero */
    } else if (touch_petrifies(game.youmonst.data) && !resists_ston(mtmp)) {
        await pline(`${Monnam(mtmp)} very hurriedly ${
            digests(mtmp.data) ? "regurgitates"
            : enfolds(mtmp.data) ? "releases"
              : "expels"} you!`);
        await expels(mtmp, mtmp.data, false);
    } else if (!u.uswldtim || game.youmonst.data.msize >= M.MZ_HUGE) {
        /* As of 3.6.2: u.uswldtim used to be set to 0 by life-saving but it
           expels now so the !u.uswldtim case is no longer possible;
           however, polymorphing into a huge form while already
           swallowed is still possible */
        await pline(`You get ${digests(mtmp.data) ? "regurgitated"
                               : enfolds(mtmp.data) ? "released"
                                 : "expelled"}!`); /* You() */
        if (game.flags.verbose
            && (digests(mtmp.data) && Slow_digestion()))
            await pline(`Obviously ${mon_nam(mtmp)} doesn't like your taste.`);
        await expels(mtmp, mtmp.data, false);
    }
    return M_ATTK_HIT;
}

// C ref: polyself.c ugolemeffects()
export async function ugolemeffects(damtype, dam) {
    const u = game.u;
    let heal = 0;

    /* We won't bother with "slow"/"haste" since players do not
     * have a monster-specific slow/haste so there is no way to
     * restore the old velocity once they are back to human.
     */
    if (u.umonnum !== M.PM_FLESH_GOLEM && u.umonnum !== M.PM_IRON_GOLEM)
        return;
    switch (damtype) {
    case M.AD_ELEC:
        if (u.umonnum === M.PM_FLESH_GOLEM)
            heal = Math.trunc((dam + 5) / 6); /* Approx 1 per die */
        break;
    case M.AD_FIRE:
        if (u.umonnum === M.PM_IRON_GOLEM)
            heal = dam;
        break;
    }
    if (heal && (u.mh < u.mhmax)) {
        u.mh += heal;
        if (u.mh > u.mhmax)
            u.mh = u.mhmax;
        game.disp_botl = true;
        await pline("Strangely, you feel better than before.");
        await exercise(A_STR, true);
    }
}

// C ref: mhitu.c explmu()
/* monster explodes in your face */
async function explmu(mtmp, mattk, ufound) {
    const u = game.u;
    let kill_agr = true;
    let not_affected;
    let tmp;

    if (mtmp.mcan)
        return M_ATTK_MISS;

    tmp = d(mattk.damn, mattk.damd);
    not_affected = defended(mtmp, mattk.adtyp);
    if (!ufound) {
        await pline(`${canseemon(mtmp) ? Monnam(mtmp) : "It"} explodes at a spot in ${
            (game.level.at(mtmp.mux, mtmp.muy).typ === WATER) /* is_waterwall() */
                ? "empty water" : "thin air"}!`);
    } else {
        await hitmsg(mtmp, mattk);
    }

    switch (mattk.adtyp) {
    case AD_COLD:
    case M.AD_FIRE:
    case M.AD_ELEC:
        await mon_explodes(mtmp, mattk);
        if (!DEADMONSTER(mtmp))
            kill_agr = false; /* lifesaving? */
        break;
    case M.AD_BLND:
        not_affected = resists_blnd(game.youmonst);
        if (ufound && !not_affected) {
            /* sometimes you're affected even if it's invisible */
            if (mon_visible(mtmp) || (rnd(tmp = Math.trunc(tmp / 2)) > u.ulevel)) {
                await pline("You are blinded by a blast of light!"); /* You() */
                await make_blinded(tmp, false);
                if (!Blind())
                    await pline("Your vision quickly clears."); /* Your1(vision_clears) */
            } else if (game.flags.verbose)
                await pline("You get the impression it was not terribly bright."); /* You() */
        }
        break;
    case M.AD_HALU:
        not_affected = not_affected
                       || Blind() || (u.umonnum === M.PM_BLACK_LIGHT
                                      || u.umonnum === M.PM_VIOLET_FUNGUS
                                      || dmgtype(game.youmonst.data, M.AD_STUN));
        if (ufound && !not_affected) {
            let chg;
            if (!Hallucination())
                await pline("You are caught in a blast of kaleidoscopic light!"); /* You() */
            /* avoid hallucinating the black light as it dies */
            await mondead(mtmp);    /* remove it from map now */
            kill_agr = false; /* already killed (maybe lifesaved) */
            chg = await make_hallucinated(game.u.uprops[HALLUC].intrinsic + tmp, false, 0);
            await pline(`You ${chg ? "are freaked out" : "seem unaffected"}.`); /* You() */
        }
        break;
    default:
        /* impossible("unknown exploder damage type %d", mattk->adtyp) */
        break;
    }
    if (not_affected) {
        await pline("You seem unaffected by it."); /* You() */
        await ugolemeffects(mattk.adtyp, tmp);
    }
    if (kill_agr && !DEADMONSTER(mtmp))
        await mondead(mtmp);
    await wake_nearto(mtmp.mx, mtmp.my, 7 * 7);
    return (!DEADMONSTER(mtmp)) ? M_ATTK_MISS : M_ATTK_AGR_DIED;
}

/* C ref: mhitu.c ld() -- leap day */
function ld() { return (yyyymmdd(0) - (getyear() * 10000)) === 0xe5; }
/* C ref: calendar.c getyear() */
function getyear() { return Math.trunc(yyyymmdd(0) / 10000); }
/* C ref: invent.c u_carried_gloves() */
function u_carried_gloves() {
    let otmp, gloves = null;

    if (game.uarmg) {
        gloves = game.uarmg;
    } else {
        for (otmp = game.invent; otmp; otmp = otmp.nobj)
            if (otmp.oclass === ARMOR_CLASS
                && objects[otmp.otyp].oc_armcat === ARM_GLOVES) { /* is_gloves() */
                gloves = otmp;
                break;
            }
    }
    return gloves;
}

// C ref: mhitu.c doseduce()
/* Returns 1 if monster teleported (or hero leaves monster's vicinity) */
export async function doseduce(mon) {
    const u = game.u;
    let ring, nring;
    const fem = (mon.data === mons[M.PM_AMOROUS_DEMON]
                 && Mgender(mon) === FEMALE); /* otherwise incubus */
    let seewho, naked; /* True iff no armor */
    let attr_tot, tried_gloves = 0;
    let qbuf, Who;

    if (mon.mcan || mon.mspec_used) {
        await pline_mon(mon, `${Monnam(mon)} acts as though ${mhe(mon)} has got a ${
            mon.mcan ? "severe " : ""}headache.`);
        return 0;
    }
    if (unresponsive()) {
        await pline_mon(mon, `${Monnam(mon)} seems dismayed at your lack of response.`);
        return 0;
    }

    seewho = canseemon(mon);
    if (!seewho)
        await pline("Someone caresses you...");
    else
        await You_feel(`very attracted to ${mon_nam(mon)}.`);
    /* cache the seducer's name in a local buffer */
    Who = (!seewho ? (fem ? "She" : "He") : Monnam(mon));

    /* if in the process of putting armor on or taking armor off,
       interrupt that activity now */
    await stop_donning(null);
    /* don't try to take off gloves if cursed weapon blocks them */
    if (welded(game.uwep))
        tried_gloves = 1;

    for (ring = game.invent; ring; ring = nring) {
        nring = ring.nobj;
        if (ring.otyp !== RIN_ADORNMENT)
            continue;
        if (fem) {
            if (ring.owornmask && game.uarmg) {
                /* don't take off worn ring if gloves are in the way */
                if (!tried_gloves++)
                    await mayberem(mon, Who, game.uarmg, "gloves");
                if (game.uarmg)
                    continue; /* next ring might not be worn */
            }
            /* confirmation prompt when charisma is high bypassed if deaf */
            if (!Deaf() && rn2(20) < ACURR(A_CHA)) {
                qbuf = safe_qbuf("\"That ", " looks pretty.  May I have it?\"",
                                 ring, xname, "ring");
                makeknown(RIN_ADORNMENT);
                /* SetVoice(mon, 0, 80, 0); */
                if (await tty_yn_function(qbuf, "yn", 'n') === 'n') /* y_n() */
                    continue;
            } else
                await pline(`${Who} decides she'd like ${yname(ring)}, and takes it.`);
            makeknown(RIN_ADORNMENT);
            /* might be in left or right ring slot or weapon/alt-wep/quiver */
            if (ring.owornmask)
                await remove_worn_item(ring, false);
            freeinv(ring);
            mpickobj(mon, ring);
        } else {
            if (game.uleft && game.uright && game.uleft.otyp === RIN_ADORNMENT
                && game.uright.otyp === RIN_ADORNMENT)
                break;
            if (ring === game.uleft || ring === game.uright)
                continue;
            if (game.uarmg) {
                /* don't put on ring if gloves are in the way */
                if (!tried_gloves++)
                    await mayberem(mon, Who, game.uarmg, "gloves");
                if (game.uarmg)
                    break; /* no point trying further rings */
            }
            /* confirmation prompt when charisma is high bypassed if deaf */
            if (!Deaf() && rn2(20) < ACURR(A_CHA)) {
                qbuf = safe_qbuf("\"That ",
                                 " looks pretty.  Would you wear it for me?\"",
                                 ring, xname, "ring");
                makeknown(RIN_ADORNMENT);
                /* SetVoice(mon, 0, 80, 0); */
                if (await tty_yn_function(qbuf, "yn", 'n') === 'n') /* y_n() */
                    continue;
            } else {
                await pline(`${Who} decides you'd look prettier wearing ${yname(ring)},`);
                await pline("and puts it on your finger.");
            }
            makeknown(RIN_ADORNMENT);
            if (!game.uright) {
                await pline(`${Who} puts ${the(xname(ring))} on your right ${body_part(HAND)}.`);
                setworn(ring, RIGHT_RING);
            } else if (!game.uleft) {
                await pline(`${Who} puts ${the(xname(ring))} on your left ${body_part(HAND)}.`);
                setworn(ring, LEFT_RING);
            } else if (game.uright && game.uright.otyp !== RIN_ADORNMENT) {
                /* note: the "replaces" message might be inaccurate if
                   hero's location changes and the process gets interrupted,
                   but trying to figure that out in advance in order to use
                   alternate wording is not worth the effort */
                await pline(`${Who} replaces ${yname(game.uright)} with ${yname(ring)}.`);
                await Ring_gone(game.uright);
                /* ring removal might cause loss of levitation which could
                   drop hero onto trap that transports hero somewhere else */
                if (u.utotype || !m_next2u(mon))
                    return 1;
                setworn(ring, RIGHT_RING);
            } else if (game.uleft && game.uleft.otyp !== RIN_ADORNMENT) {
                /* see "replaces" note above */
                await pline(`${Who} replaces ${yname(game.uleft)} with ${yname(ring)}.`);
                await Ring_gone(game.uleft);
                if (u.utotype || !m_next2u(mon))
                    return 1;
                setworn(ring, LEFT_RING);
            } else {
                /* impossible("ring replacement") */
            }
            await Ring_on(ring);
            await prinv(null, ring, 0);
        }
    }

    naked = (!game.uarmc && !game.uarmf && !game.uarmg && !game.uarms
             && !game.uarmh && !game.uarmu);
    await urgent_pline(`${Who} ${
        Deaf() ? "seems to murmur into your ear"
        : naked ? "murmurs sweet nothings into your ear"
          : "murmurs in your ear"}${
        naked ? "" : ", while helping you undress"}.`);
    await mayberem(mon, Who, game.uarmc, cloak_simple_name(game.uarmc));
    if (!game.uarmc)
        await mayberem(mon, Who, game.uarm, suit_simple_name(game.uarm));
    await mayberem(mon, Who, game.uarmf, "boots");
    if (!tried_gloves)
        await mayberem(mon, Who, game.uarmg, "gloves");
    await mayberem(mon, Who, game.uarms, "shield");
    await mayberem(mon, Who, game.uarmh, helm_simple_name(game.uarmh));
    if (!game.uarmc && !game.uarm)
        await mayberem(mon, Who, game.uarmu, "shirt");

    /* removing armor (levitation boots, or levitation ring to make
       room for adornment ring with incubus case) might result in the
       hero falling through a trap door or landing on a teleport trap
       and changing location, so hero might not be adjacent to seducer
       any more (mayberem() has its own adjacency test so we don't need
       to check after each potential removal) */
    if (u.utotype || !m_next2u(mon))
        return 1;

    if (game.uarm || game.uarmc) {
        if (!Deaf()) {
            if (!(ld() && mon.female)) {
                /* SetVoice(mon, 0, 80, 0); */
                await verbalize(`You're such a ${
                    game.flags.female ? "sweet lady" : "nice guy"}; I wish...`);
            } else {
                const yourgloves = u_carried_gloves();

                /* have her call your gloves by their correct
                   name, possibly revealing them to you */
                if (yourgloves)
                    observe_object(yourgloves);
                await verbalize(`Well, then you owe me ${
                    yourgloves ? yname(yourgloves) : "twelve pairs of gloves"}${
                    yourgloves ? " and eleven more pairs of gloves" : ""}!`);
            }
        } else if (seewho)
            await pline_mon(mon, `${Monnam(mon)} appears to sigh.`);
        /* else no regret message if can't see or hear seducer */

        if (!await tele_restrict(mon))
            await rloc(mon, RLOC_MSG);
        return 1;
    }
    if (u.ualign.type === A_CHAOTIC)
        adjalign(1);

    /* by this point you have discovered mon's identity, blind or not... */
    await urgent_pline(
        `Time stands still while you and ${noit_mon_nam(mon)} lie in each other's arms...`);
    /* 3.6.1: a combined total for charisma plus intelligence of 35-1
       used to guarantee successful outcome; now total maxes out at 32
       as far as deciding what will happen; chance for bad outcome when
       Cha+Int is 32 or more is 2/35, a bit over 5.7% */
    attr_tot = ACURR(A_CHA) + ACURR(A_INT);
    if (rn2(35) > Math.min(attr_tot, 32)) {
        /* Don't bother with mspec_used here... it didn't get tired! */
        await pline(`${noit_Monnam(mon)} seems to have enjoyed it more than you...`);
        switch (rn2(5)) {
        case 0:
            await You_feel("drained of energy.");
            u.uen = 0;
            u.uenmax -= rnd(Half_physical_damage() ? 5 : 10);
            await exercise(A_CON, false);
            if (u.uenmax < 0)
                u.uenmax = 0;
            break;
        case 1:
            await pline("You are down in the dumps."); /* You() */
            await adjattrib(A_CON, -1, true);
            await exercise(A_CON, false);
            game.disp_botl = true;
            break;
        case 2:
            await pline("Your senses are dulled."); /* Your() */
            await adjattrib(A_WIS, -1, true);
            await exercise(A_WIS, false);
            game.disp_botl = true;
            break;
        case 3:
            if (!resists_drli(game.youmonst)) {
                await You_feel("out of shape.");
                await losexp("overexertion");
            } else {
                await pline("You have a curious feeling..."); /* You() */
            }
            await exercise(A_CON, false);
            await exercise(A_DEX, false);
            await exercise(A_WIS, false);
            break;
        case 4: {
            let tmp;

            await You_feel("exhausted.");
            await exercise(A_STR, false);
            tmp = rn1(10, 6);
            await losehp(Maybe_Half_Phys(tmp), "exhaustion", KILLED_BY);
            break;
        } /* case 4 */
        } /* switch */
    } else {
        mon.mspec_used = rnd(100); /* monster is worn out */
        await pline(`You seem to have enjoyed it more than ${noit_mon_nam(mon)}...`); /* You() */
        switch (rn2(5)) {
        case 0:
            await You_feel("raised to your full potential.");
            await exercise(A_CON, true);
            u.uen = (u.uenmax += rnd(5));
            if (u.uenmax > (u.uenpeak || 0))
                u.uenpeak = u.uenmax;
            break;
        case 1:
            await You_feel("good enough to do it again.");
            await adjattrib(A_CON, 1, true);
            await exercise(A_CON, true);
            game.disp_botl = true;
            break;
        case 2:
            await pline(`You will always remember ${noit_mon_nam(mon)}...`); /* You() */
            await adjattrib(A_WIS, 1, true);
            await exercise(A_WIS, true);
            game.disp_botl = true;
            break;
        case 3:
            await pline("That was a very educational experience.");
            await pluslvl(false);
            await exercise(A_WIS, true);
            break;
        case 4:
            await You_feel("restored to health!");
            u.uhp = u.uhpmax;
            if (Upolyd())
                u.mh = u.mhmax;
            await exercise(A_STR, true);
            game.disp_botl = true;
            break;
        }
    }

    if (mon.mtame) { /* don't charge */
        ;
    } else if (rn2(20) < ACURR(A_CHA)) {
        await pline(`${noit_Monnam(mon)} demands that you pay ${
            noit_mhim(mon)}, but you refuse...`);
    } else if (u.umonnum === M.PM_LEPRECHAUN) {
        await pline_mon(mon, `${noit_Monnam(mon)} tries to take your gold, but fails...`);
    } else {
        let cost;
        const umoney = money_cnt(game.invent);

        if (umoney > LARGEST_INT - 10)
            cost = rnd(LARGEST_INT) + 500;
        else
            cost = rnd(umoney + 10) + 500;
        if (mon.mpeaceful) {
            cost = Math.trunc(cost / 5);
            if (!cost)
                cost = 1;
        }
        if (cost > umoney)
            cost = umoney;
        if (!cost) {
            if (!Deaf()) {
                /* SetVoice(mon, 0, 80, 0); */
                await verbalize("It's on the house!");
            } else {
                await pline("No charge.");
            }
        } else {
            await pline_mon(mon, `${noit_Monnam(mon)} takes ${cost} ${
                currency(cost)} for services rendered!`);
            await money2mon(mon, cost);
            game.disp_botl = true;
        }
    }
    if (!rn2(25))
        mon.mcan = 1; /* monster is worn out */
    if (!await tele_restrict(mon))
        await rloc(mon, RLOC_MSG);
    return 1;
}

// C ref: mhitu.c mayberem()
/* 'mon' tries to remove a piece of hero's armor */
async function mayberem(mon,
                        seducer, /* only used for alternate message */
                        obj, str) {
    let qbuf;

    if (!obj || !obj.owornmask)
        return;
    /* removal of a previous item might have sent the hero elsewhere
       (loss of levitation that leads to landing on a transport trap) */
    if (game.u.utotype || !m_next2u(mon))
        return;

    /* being deaf overrides confirmation prompt for high charisma */
    if (Deaf()) {
        await pline(`${seducer} takes off your ${str}.`);
    } else if (rn2(20) < ACURR(A_CHA)) {
        /* SetVoice(mon, 0, 80, 0); -- y_n aka yn_function is set up for this */
        qbuf = `"Shall I remove your ${str}, ${
            (!rn2(2) ? "lover" : !rn2(2) ? "dear" : "sweetheart")}?"`;
        if (await tty_yn_function(qbuf, "yn", 'n') === 'n') /* y_n() */
            return;
    } else {
        const hairbuf = `let me run my fingers through your ${body_part(HAIR)}`;

        /* SetVoice(mon, 0, 80, 0); */
        await verbalize(`Take off your ${str}; ${
            (obj === game.uarm)
               ? "let's get a little closer"
               : (obj === game.uarmc || obj === game.uarms)
                  ? "it's in the way"
                  : (obj === game.uarmf)
                     ? "let me rub your feet"
                     : (obj === game.uarmg)
                        ? "they're too clumsy"
                        : (obj === game.uarmu)
                           ? "let me massage you"
                           /* obj == uarmh */
                           : hairbuf}.`);
    }
    await remove_worn_item(obj, true);
}

// C ref: mhitu.c passiveum()
async function passiveum(olduasmon, mtmp, mattk) {
    let i, tmp;
    let oldu_mattk = null;

    for (i = 0; !oldu_mattk; i++) {
        if (i >= NATTK)
            return M_ATTK_HIT;
        if ((olduasmon.mattk[i]?.aatyp ?? AT_NONE) === AT_NONE
            || olduasmon.mattk[i].aatyp === AT_BOOM)
            oldu_mattk = olduasmon.mattk[i] || { aatyp: AT_NONE, adtyp: AD_PHYS,
                                                  damn: 0, damd: 0 };
    }
    if (oldu_mattk.damn)
        tmp = d(oldu_mattk.damn, oldu_mattk.damd);
    else if (oldu_mattk.damd)
        tmp = d(olduasmon.mlevel + 1, oldu_mattk.damd);
    else
        tmp = 0;

    /* These affect the enemy even if you were "killed" (rehumanized) */
    switch (oldu_mattk.adtyp) {
    case AD_ACID:
        if (!rn2(2)) {
            await pline_mon(mtmp, `${Monnam(mtmp)} is splashed by ${
                  /* temporary? hack for sequencing issue:  "your acid"
                     looks strange coming immediately after player has
                     been told that hero has reverted to normal form */
                  !Upolyd() ? "" : "your "}${hliquid_pu("acid")}!`);
            if (resists_acid_pu(mtmp)) {
                await pline_mon(mtmp, `${Monnam(mtmp)} is not affected.`);
                tmp = 0;
            }
        } else
            tmp = 0;
        if (!rn2(30))
            await erode_armor_pu(mtmp, ERODE_CORRODE_PU);
        if (!rn2(6))
            await acid_damage_pu(mtmp.mw || null /* MON_WEP(mtmp) */);
        return await assess_dmg_mu(mtmp, tmp);
    case AD_STON: /* cockatrice */
    {
        let protector = attk_protection_pu(mattk.aatyp),
             wornitems = mtmp.misc_worn_check;

        /* wielded weapon gives same protection as gloves here */
        if (mtmp.mw)
            wornitems |= W_ARMG_PU;

        if (!resists_ston_pu(mtmp)
            && (protector === 0
                || (protector !== ~0
                    && (wornitems & protector) !== protector))) {
            if (poly_when_stoned_pu(mtmp.data)) {
                await mon_to_stone_pu(mtmp);
                return 1;
            }
            await pline_mon(mtmp, `${Monnam(mtmp)} turns to stone!`);
            game.stoned = 1;
            await xkilled_mu(mtmp, XKILL_NOMSG_MU);
            if (!(mtmp.mhp < 1)) /* !DEADMONSTER(mtmp) */
                return M_ATTK_HIT;
            return M_ATTK_AGR_DIED;
        }
        return M_ATTK_HIT;
    }
    case AD_ENCH: /* KMH -- remove enchantment (disenchanter) */
        if (mon_currwep) {
            /* by_you==True: passive counterattack to hero's action
               is hero's fault */
            drain_item_pu(mon_currwep, true);
            /* No message */
        }
        return M_ATTK_HIT;
    default:
        break;
    }
    if (!Upolyd())
        return M_ATTK_HIT;

    /* These affect the enemy only if you are still a monster */
    if (rn2(3))
        switch (oldu_mattk.adtyp) {
        case AD_PHYS:
            if (oldu_mattk.aatyp === AT_BOOM) {
                await You("explode!");
                /* KMH, balance patch -- this is okay with unchanging */
                await rehumanize();
                return await assess_dmg_mu(mtmp, tmp);
            }
            break;
        case M.AD_PLYS: /* Floating eye */
            if (tmp > 127)
                tmp = 127;
            if (game.u.umonnum === M.PM_FLOATING_EYE) {
                if (!rn2(4))
                    tmp = 127;
                if (mtmp.mcansee && haseyes_mu(mtmp.data) && rn2(3)
                    && (perceives(mtmp.data) || !Invis())) {
                    if (Blind()) {
                        await pline(`As a blind ${
                            pmname_mu(game.youmonst.data,
                                      game.flags.female ? FEMALE : MALE_MU)
                        }, you cannot defend yourself.`);
                    } else {
                        if (await mon_reflects_mu(mtmp,
                                                  "Your gaze is reflected by %s %s."))
                            return 1;
                        await pline_mon(mtmp, `${Monnam(mtmp)} is frozen by your gaze!`);
                        paralyze_monst_mu(mtmp, tmp);
                        return M_ATTK_AGR_DONE;
                    }
                }
            } else { /* gelatinous cube */
                await pline_mon(mtmp, `${Monnam(mtmp)} is frozen by you.`);
                paralyze_monst_mu(mtmp, tmp);
                return M_ATTK_AGR_DONE;
            }
            return M_ATTK_HIT;
        case AD_COLD: /* Brown mold or blue jelly */
            if (resists_cold_mu(mtmp)) {
                await shieldeff_mu(mtmp.mx, mtmp.my);
                await pline_mon(mtmp, `${Monnam(mtmp)} is mildly chilly.`);
                await golemeffects_mu(mtmp, AD_COLD, tmp);
                tmp = 0;
                break;
            }
            await pline_mon(mtmp, `${Monnam(mtmp)} is suddenly very cold!`);
            game.u.mh += Math.trunc((tmp + rn2(2)) / 2);
            if (game.u.mhmax < game.u.mh)
                game.u.mhmax = game.u.mh;
            if (game.u.mhmax > ((game.youmonst.data.mlevel + 1) * 8))
                await split_mon(game.youmonst, mtmp);
            break;
        case M.AD_STUN: /* Yellow mold */
            if (!mtmp.mstun) {
                mtmp.mstun = 1;
                await pline_mon(mtmp, `${Monnam(mtmp)} ${
                    makeplural(stagger_mu(mtmp.data, "stagger"))}.`);
            }
            tmp = 0;
            break;
        case M.AD_FIRE: /* Red mold */
            if (resists_fire_mu(mtmp)) {
                await shieldeff_mu(mtmp.mx, mtmp.my);
                await pline_mon(mtmp, `${Monnam(mtmp)} is mildly warm.`);
                await golemeffects_mu(mtmp, M.AD_FIRE, tmp);
                tmp = 0;
                break;
            }
            await pline_mon(mtmp, `${Monnam(mtmp)} is suddenly very hot!`);
            break;
        case M.AD_ELEC:
            if (resists_elec_mu(mtmp)) {
                await shieldeff_mu(mtmp.mx, mtmp.my);
                await pline_mon(mtmp, `${Monnam(mtmp)} is slightly tingled.`);
                await golemeffects_mu(mtmp, M.AD_ELEC, tmp);
                tmp = 0;
                break;
            }
            await pline_mon(mtmp, `${Monnam(mtmp)} is jolted with your electricity!`);
            break;
        default:
            tmp = 0;
            break;
        }
    else
        tmp = 0;

    return await assess_dmg_mu(mtmp, tmp);
}

// C ref: mhitu.c assess_dmg()
async function assess_dmg_mu(mtmp, tmp) {
    if ((mtmp.mhp -= tmp) <= 0) {
        await pline_mon(mtmp, `${Monnam(mtmp)} dies!`);
        await xkilled_mu(mtmp, XKILL_NOMSG_MU);
        if (!(mtmp.mhp < 1)) /* !DEADMONSTER(mtmp) */
            return M_ATTK_HIT;
        return M_ATTK_AGR_DIED;
    }
    return M_ATTK_HIT;
}

void mon_currwep; void Blind; void AT_GAZE;

// C ref: mhitu.c cloneu()
export function cloneu() {
    const u = game.u;
    let mon;
    const mndx = monsndx_cu(game.youmonst.data);

    if (u.mh <= 1)
        return null;
    if (game.mvitals[mndx].mvflags & G_EXTINCT_CU)
        return null;
    mon = makemon_cu(game.youmonst.data, u.ux, u.uy,
                     NO_MINVENT | MM_EDOG | MM_NOMSG_CU);
    if (!mon)
        return null;
    mon.mcloned = 1;
    mon = christen_monst(mon, game.plname);
    initedog(mon, true);
    mon.m_lev = game.youmonst.data.mlevel;
    mon.mhpmax = u.mhmax;
    mon.mhp = Math.trunc(u.mh / 2);
    u.mh -= mon.mhp;
    game.disp_botl = true;
    return mon;
}
