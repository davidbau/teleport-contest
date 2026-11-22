"""Wizard-mode scenarios for gameplay functions no local recording runs (tools/coverage).

    python3 tools/fuzz/scenarios1.py <out-dir> [name...]

Each scenario is built against the C recorder (scen.py) and its final input is saved to
<out-dir>/<name>.session.json, ready for scripts/record-session.mjs. The comment on each names
the never-run functions it aims at.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scen import Scen

W = '20s'   # wait a little


def whistle():  # use_whistle, o_unleash
    s = Scen('whistle', 'Knight', 11)
    l = s.wish('tin whistle'); s.k('a' + l).esc().k('a' + l).esc()
    le = s.wish('leash'); d = s.adjacent('u')
    if d: s.k('a' + le + d).esc().k('a' + le + d).esc()
    return s.k(W)


def joust():  # joust, hmon_hitmon_jousting
    s = Scen('joust', 'Knight', 12, pet=True)
    d = s.adjacent('u')
    s.k('#ride\n' + d + 'y').esc(3)
    s.k('w' + 'b').esc()          # Knights carry a lance as b
    for _ in range(4):
        s.mon('jackal')
        s.attack('d', 4)
    return s.k(W)


def nymph():  # stealarm, thiefdead, maybe_absorb_item
    s = Scen('nymph', 'Valkyrie', 13)
    a = s.wish('plate mail'); s.k('W' + a).esc(3).k('10s')
    s.mon('water nymph')
    s.wait(12)
    s.mon('water nymph'); s.attack('n', 6); s.wait(6)
    return s.k(W)


def longworm():  # cutworm, worm_nomove, wseg_at, redraw_worm, size_wseg
    s = Scen('longworm', 'Samurai', 14)
    s.k('#levelchange\n12\n').esc()
    s.mon('long worm')
    s.wait(40)
    for _ in range(10):
        s.attack('w', 1)
        s.wait(2)
    return s.k(W)


def sickness():  # sickness_dialogue
    s = Scen('sick', 'Valkyrie', 15)
    s.intrinsic('Sick')
    s.wait(25)
    p = s.wish('blessed potion of healing'); s.k('q' + p).esc(3)
    s.intrinsic('Sick')
    return s.wait(40)


def casters():  # mcast_* (mage and cleric spells), touch_of_death
    s = Scen('casters', 'Valkyrie', 16)
    s.k('#levelchange\n30\n').esc()
    for m in ['lich', 'Arch Priest', 'master lich', 'aligned priest', 'dark one', 'Grand Master']:
        s.mon(m)
        s.wait(12)
    return s.k(W)


def engulfers():  # mhitm_ad_dgst, gulpmm, mhitm_ad_dren
    s = Scen('engulf', 'Valkyrie', 17)
    s.k('#levelchange\n20\n').esc()
    s.mon('purple worm'); s.wait(15); s.attack('w', 6); s.wait(10)
    s.mon('energy vortex'); s.wait(15)
    s.k('#polyself\npurple worm\n').esc(3); s.mon('jackal'); s.attack('d', 4); s.wait(10)
    return s.k(W)


def oddattacks():  # mhitm_ad_conf, _stun, _halu, _poly, _dise, _pest, _famn, _deth
    s = Scen('oddatk', 'Valkyrie', 18)
    s.k('#levelchange\n30\n').esc()
    for m in ['umber hulk', 'genetic engineer', 'black light', 'Yeenoghu', 'Pestilence', 'Famine', 'Death', 'chickatrice']:
        s.mon(m)
        s.wait(10)
    return s.k(W)


def terrainfx():  # lava_damage, sink_into_lava, fire_damage(_chain), breaksink, sink_backs_up, item_on_ice
    s = Scen('terrain', 'Valkyrie', 19)
    s.k('l').terrain('sink'); s.k('h')
    for _ in range(6): s.k('\x04l').esc()
    s.wish('3 scrolls of light'); s.wish('2 potions of water')
    s.k('k').terrain('fire trap'); s.k('j'); s.k('ky').esc(3).k('j')
    s.k('j').terrain('ice'); dg = s.wish('dagger'); s.k('d' + dg).esc(); s.wait(3); s.k('k')
    s.terrain('lava'); s.wait(3)
    return s.k(W)


def tree():  # is_treefruit, rnd_treefruit_at
    s = Scen('tree', 'Valkyrie', 20)
    s.k('l').terrain('tree'); s.k('h')
    for _ in range(8): s.k('\x04l').esc()
    return s.k(',').esc(3).k(W)


def boobytrap():  # b_trapped, chest_trap, disarm
    s = Scen('boobytrap', 'Rogue', 21)
    b = s.wish('trapped large box'); s.k('d' + b).esc(3)
    s.k('#untrap\n.y').esc(3).k('#loot\ny').esc(3).k('o').esc(3)
    c = s.wish('trapped chest'); s.k('d' + c).esc(3).k('#loot\nyy').esc(3).k('#force\ny').esc(3)
    return s.k(W)


def polymonster():  # dogaze, dosummon, doremove, dopoly, uunstick
    s = Scen('polymon', 'Wizard', 22)
    for m in ['vampire lord', 'werewolf', 'umber hulk', 'nymph', 'chameleon', 'mind flayer']:
        s.mon('jackal')
        s.k('#polyself\n' + m + '\n').esc(3)
        s.k('#monster\n').esc(3).k('l').esc()
        s.wait(3)
    return s.k(W)


def towels():  # wet_a_towel, dry_a_towel, finish_towel_change
    s = Scen('towel', 'Tourist', 23)
    t = s.wish('towel')
    s.k('l').terrain('fountain'); s.k('h')
    s.k('#dip\n' + t + 'y').esc(3).k('a' + t).esc(3).k('P' + t).esc(3).k(W)
    return s.k('a' + t).esc(3)


def spells():  # cast_protection, spell_backfire, confused_book, tport_spell
    s = Scen('spells', 'Priest', 24)
    b = s.wish('blessed spellbook of protection'); s.k('r' + b).esc(3); s.wait(30)
    s.k('Zc').esc(3).k('Zc').esc(3)
    p = s.wish('potion of confusion'); s.k('q' + p).esc(3)
    s.k('Za').esc(3)
    b2 = s.wish('spellbook of teleport away'); s.k('r' + b2 + 'y').esc(3); s.wait(30)
    return s.wait(10)


def eats():  # eatmdone, use_tin_opener, tinopen_ok, food_substitution
    s = Scen('eats', 'Caveman', 25)
    c = s.wish('small mimic corpse'); s.k('e' + c + 'y').esc(3).k('s' * 30)
    o = s.wish('tin opener'); s.k('w' + o).esc()
    t = s.wish('tin of lichen meat'); s.k('e' + t + 'y').esc(3).k('s' * 10).esc(3)
    s.k('#wizintrinsic\n').esc(3)
    return s.k(W)


def lights():  # obj_split_light_source, obj_merge_light_sources, obj_move_light_source, lantern_message, see_lamp_flicker
    s = Scen('lights', 'Archeologist', 26)
    c = s.wish('3 wax candles'); s.k('a' + c + 'y').esc(3)
    s.k('d2' + c).esc(3).k(',').esc(3)
    lam = s.wish('oil lamp'); s.k('a' + lam).esc(3)
    s.k('t' + lam + 'l').esc(3)
    for _ in range(9): s.k('100s').esc(3)
    return s


def bagbomb():  # boh_loss, reverse_loot, container_gone
    s = Scen('bagbomb', 'Wizard', 27)
    b = s.wish('bag of holding'); w = s.wish('wand of cancellation')
    s.wish('2 scrolls of identify')
    s.k('a' + b + 'i').k(w + '\r').esc(3)
    b2 = s.wish('bag of holding'); s.k('a' + b2 + 'i').k('A\r').esc(3).k('#tip\n' + b2).esc(3)
    return s.k(W)


def altar():  # offer_fake_amulet, offer_negative_valued, offer_too_soon, altar_wrath
    s = Scen('altar', 'Priest', 28)
    s.terrain('altar')
    f = s.wish('cheap plastic imitation of the Amulet of Yendor'); s.k('#offer\n' + f + 'y').esc(3)
    s.mon('jackal'); s.attack('d', 4); s.k('#offer\ny').esc(3)
    s.k('l').terrain('chaotic altar'); s.k('#offer\n').esc(3)
    s.k('\x04h').esc(3)
    return s.k(W)


def identify():  # menu_identify
    s = Scen('identify', 'Wizard', 29)
    for it in ['ring of free action', 'amulet of strangulation', 'wand of striking', 'potion of see invisible']:
        s.wish(it)
    r = s.wish('blessed scroll of identify')
    return s.k('r' + r).k('abc\r').esc(3).k(W)


def underwater():  # under_water, under_ground
    s = Scen('underwater', 'Valkyrie', 30)
    a = s.wish('amulet of magical breathing'); s.k('P' + a).esc(3)
    s.terrain('pool'); s.wait(3); s.k('l').esc(3).k('h').esc(3)
    return s.k(W)


def graves():  # disturb_grave, blengr
    s = Scen('graves', 'Archeologist', 31)
    s.terrain('grave')
    p = 'e'   # Archeologists carry the pick-axe as e
    s.k('a' + p + '>').esc(3); s.wait(8)
    b = s.wish('blindfold'); s.k('P' + b).esc(3).k('E-' + 'n' + 'x\n').esc(3).k('R' + b).esc(3)
    return s.k(W)


def demons():  # msummon, demon_talk, dprince, lminion
    s = Scen('demons', 'Wizard', 32, align='chaotic')
    s.k('#levelchange\n25\n').esc()
    for m in ['nalfeshnee', 'Orcus', 'Juiblex', 'Baalzebub', 'pit fiend']:
        s.mon(m)
        s.wait(6); s.k('#chat\n').esc(3)
    return s.k(W)


def shopstuff():  # shkcatch, costly_gold, credit_report, make_angry_shk, litter_scatter
    s = Scen('shop', 'Tourist', 33)
    s.k('\x16' + '2\n').esc()
    s.mon('shopkeeper')
    p = s.wish('pick-axe')
    d = s.adjacent('@')
    if d: s.k('t' + p + d).esc(3).k('#chat\n' + d).esc(3)
    return s.k(W)


def stoning():  # do_stone_mon, mon_to_stone, theft_petrifies, instapetrify
    s = Scen('stoning', 'Valkyrie', 34)
    g = s.wish('leather gloves'); s.k('W' + g).esc(3)
    c = s.wish('cockatrice corpse'); s.k('w' + c).esc(3)
    for m in ['jackal', 'nymph', 'gnome']:
        s.mon(m); s.attack({'jackal': 'd', 'nymph': 'n', 'gnome': 'G'}[m], 3)
    s.mon('chickatrice'); s.wait(8)
    return s.k(W)


def poisoned():  # hmon_hitmon_poison, mhitm_really_poison, hmon_hitmon_msg_lightobj
    s = Scen('poison', 'Valkyrie', 35)
    d = s.wish('poisoned orcish dagger'); s.k('w' + d).esc(3)
    for _ in range(3):
        s.mon('hill orc'); s.attack('o', 5)
    lam = s.wish('oil lamp'); s.k('a' + lam).esc(3).k('w' + lam).esc(3)
    s.mon('jackal'); s.attack('d', 4)
    return s.k(W)


def camera():  # flash_mon, release_hold, zap_steed
    s = Scen('camera', 'Knight', 36, pet=True)
    d = s.adjacent('u'); s.k('#ride\n' + d + 'y').esc(3)
    c = s.wish('expensive camera')
    s.mon('owlbear'); d = s.adjacent('Y')
    if d: s.k('a' + c + d).esc(3)
    w = s.wish('wand of striking'); s.k('z' + w + '>').esc(3)
    return s.k(W)


def eggs():  # revive_egg, montraits, create_polymon
    s = Scen('eggs', 'Wizard', 37)
    e = s.wish('3 cockatrice eggs'); s.k('d' + e).esc(3)
    z = s.wish('wand of undead turning'); s.k('z' + z + '.').esc(3)
    s.wish('10 iron chains'); s.k('D\r').esc(3).k('A\r').esc(3)
    s.k('D').k('a').k('\r').esc(3)
    p = s.wish('wand of polymorph'); s.k('z' + p + '.').esc(3)
    return s.k(W)


def grease():  # grease_protect, disarm_holdingtrap, back_on_ground, rescued_from_terrain
    s = Scen('grease', 'Valkyrie', 38)
    c = s.wish('can of grease'); cl = s.wish('cloak of protection'); s.k('W' + cl).esc(3)
    s.k('a' + c + cl).esc(3)
    s.k('l').terrain('bear trap'); s.k('h').k('l').esc(3).k('#untrap\nh').esc(3)
    s.k('h' * 4).esc(3)
    return s.k(W)


ALL = [whistle, joust, nymph, longworm, sickness, casters, engulfers, oddattacks, terrainfx, tree,
       boobytrap, polymonster, towels, spells, eats, lights, bagbomb, altar, identify, underwater,
       graves, demons, shopstuff, stoning, poisoned, camera, eggs, grease]

if __name__ == '__main__':
    out = sys.argv[1]
    want = set(sys.argv[2:])
    for f in ALL:
        if want and f.__name__ not in want:
            continue
        try:
            s = f()
            s.k('\x1bi\x1b\x18 \x1b')
            s.save_to(os.path.join(out, f'scen-{f.__name__}.session.json'))
            print('ok', f.__name__, len(s.moves))
        except Exception as e:
            print('FAIL', f.__name__, type(e).__name__, e)
