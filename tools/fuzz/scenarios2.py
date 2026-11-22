"""Second batch of wizard-mode scenarios for never-run gameplay functions (see scenarios1.py).

    python3 tools/fuzz/scenarios2.py <out-dir> [name...]
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scen import Scen


def tough(s, lvl=30):
    return s.k('#levelchange\n%d\n' % lvl).esc()


def riders():  # mhitm_ad_pest, _famn, _deth, diseasemu, touch_of_death
    s = tough(Scen('riders', 'Valkyrie', 41))
    for m in ['Pestilence', 'Famine', 'Death', 'Demogorgon', 'Juiblex']:
        s.mon(m); s.wait(8)
    return s


def tamefights():  # gulpmm, gazemm, mdisplacem, xdrainenergym, mhitm_ad_dgst/_conf/_stun/_slow/_dren
    s = tough(Scen('tamefights', 'Valkyrie', 42))
    for t in ['purple worm', 'umber hulk', 'displacer beast', 'energy vortex', 'beholder', 'abbot', 'yellow mold', 'skeleton']:
        s.mon('tame ' + t)
        s.mon('jackal', 2); s.mon('hill orc')
        s.wait(10)
    return s


def youattack():  # uhitm with odd attacks: mhitm_ad_dgst, _stun, _slow, _halu, explum
    s = tough(Scen('youattack', 'Valkyrie', 43))
    for form, foe, ch in [('purple worm', 'jackal', 'd'), ('skeleton', 'jackal', 'd'), ('energy vortex', 'jackal', 'd'),
                          ('black light', 'jackal', 'd'), ('umber hulk', 'jackal', 'd')]:
        s.k('#polyself\n' + form + '\n').esc(3)
        s.mon(foe); s.attack(ch, 3); s.wait(2)
        s.k('#monster\n').esc(3)
    return s


def monslow():  # u_slow_down, mhitm_ad_slow, mhitm_ad_conf, mhitm_ad_stun
    s = tough(Scen('monslow', 'Samurai', 44))
    for m in ['skeleton', 'shade', 'ice devil', 'beholder', 'umber hulk', 'Baalzebub', 'abbot']:
        s.mon(m); s.wait(8)
    return s


def casters2():  # remaining mcast_* spells
    s = tough(Scen('casters2', 'Valkyrie', 45))
    for m in ['Arch Priest', 'lich', 'nalfeshnee', 'master lich', 'arch-lich', 'Dark One', 'aligned priest', 'Elvenking', 'titan']:
        s.mon(m); s.wait(14)
    return s


def dogstarve():  # dog_starve
    s = Scen('dogstarve', 'Wizard', 46, pet=True)
    s.k('#terrain\n').esc(3)
    for _ in range(24):
        s.k('100s').esc(3)
    return s


def potions():  # peffect_acid, explode_oil, splatter_burning_oil, adjuhploss, extremeattr, restore_attrib
    s = Scen('potions', 'Valkyrie', 47)
    a = s.wish('potion of acid'); s.k('q' + a).esc(3)
    o = s.wish('2 potions of oil'); s.k('a' + o).esc(3).k('t' + o + 'l').esc(3)
    g = s.wish('6 blessed potions of gain ability')
    for _ in range(6): s.k('q' + g).esc(3)
    w = s.wish('cursed potion of gain ability'); s.k('q' + w).esc(3)
    p = s.wish('potion of sickness'); s.k('q' + p).esc(3)
    r = s.wish('blessed potion of restore ability'); s.wait(30); s.k('q' + r).esc(3)
    return s.wait(5)


def eggsit():  # lay_an_egg, eating_glob
    s = Scen('eggsit', 'Valkyrie', 48)
    s.k('#polyself\ncockatrice\n').esc(3).k('#sit\n').esc(3)
    s.k('#polyself\nhuman\n').esc(3).k('#polyself\nyellow mold\n').esc(3).k('#sit\n').esc(3)
    s.k('#polyself\nhuman\n').esc(3)
    g = s.wish('glob of gray ooze'); s.k('e' + g + 'y').esc(3); s.wait(5)
    return s


def music():  # calm_nymphs, obj_to_instr
    s = Scen('music', 'Valkyrie', 49)
    h = s.wish('wooden harp')
    s.mon('water nymph'); s.mon('mountain nymph')
    s.k('a' + h).esc(3).k('a' + h + 'n').esc(3); s.wait(4)
    d = s.wish('leather drum'); s.k('a' + d).esc(3)
    return s


def invokes():  # invoke_* for the artifacts that have them
    s = tough(Scen('invokes', 'Priest', 50))
    for art in ['Grimtooth', 'Sunsword', 'Palantir of Westernesse', 'Staff of Aesculapius',
                'Mitre of Holiness', 'Longbow of Diana', 'Master Key of Thievery']:
        l = s.wish(art)
        if l:
            s.mon('jackal')
            s.k('#invoke\n' + l).k('l').esc(3)
            s.wait(2)
            s.k('#invoke\n' + l).k('l').esc(3)
    return s


def silver():  # silver_sears, wielding_corpse
    s = Scen('silver', 'Valkyrie', 51)
    s.k('#polyself\nvampire\n').esc(3)
    r = s.wish('silver saber'); s.k('w' + r).esc(3)
    g = s.wish('silver ring mail'); s.k('W' + g).esc(3); s.wait(3)
    s.k('#polyself\nhuman\n').esc(3)
    c = s.wish('lizard corpse'); s.k('w' + c).esc(3)
    return s.wait(2)


def readmisc():  # seffect_blank_paper, p_glow3, apron_text, display_stinking_cloud_positions
    s = Scen('readmisc', 'Healer', 52)
    b = s.wish('scroll of blank paper'); s.k('r' + b).esc(3)
    w = s.wish('dagger'); s.k('w' + w).esc(3)
    e = s.wish('cursed scroll of enchant weapon'); s.k('r' + e).esc(3)
    a = s.wish('alchemy smock'); s.k('r' + a).esc(3)
    c = s.wish('scroll of stinking cloud'); s.k('r' + c).k('llll.').esc(3)
    return s.wait(4)


def armormenus():  # cancel_don, any_worn_armor_ok, count_worn_armor, already_wearing2, this_type_only, adjust_split
    s = Scen('armormenus', 'Valkyrie', 53)
    for it in ['leather cloak', 'elven leather helm', 'leather gloves', 'high boots']:
        l = s.wish(it); s.k('W' + l).esc(3)
    s.k('A').k('A\r').esc(3)
    p = s.wish('plate mail'); s.k('W' + p).esc(1); s.mon('jackal'); s.wait(6)
    s.k('I').k('[').esc(3).k('Iu').esc(3).k('IX').esc(3)
    d = s.wish('10 darts'); s.k('#adjust\n3' + d + 'z').esc(3)
    s.k('D').k('[\r').esc(3).k('D').k('A\r').esc(3)
    return s


def zaps():  # release_hold, revive_egg, create_polymon, polyuse, ubreatheu, spell_hit_bonus, montraits
    s = tough(Scen('zaps', 'Wizard', 54))
    s.mon('owlbear'); s.wait(4)
    t = s.wish('wand of teleportation'); s.k('z' + t + '.').esc(3)
    s.wish('20 iron chains'); s.k('D').k('A\r').esc(3)
    p = s.wish('wand of polymorph'); s.k('z' + p + '>').esc(3)
    e = s.wish('2 lizard eggs'); s.k('d' + e).esc(3)
    u = s.wish('wand of undead turning'); s.k('z' + u + '>').esc(3)
    s.k('#polyself\nred dragon\n').esc(3).k('#monster\n.').esc(3).k('#polyself\nhuman\n').esc(3)
    s.mon('jackal'); s.k('Za').k('l').esc(3)
    return s.wait(2)


def gulp():  # mhitm_ad_dgst, mhitm_ad_dren via engulfing you
    s = tough(Scen('gulp', 'Valkyrie', 55))
    for m in ['purple worm', 'energy vortex', 'Juiblex']:
        s.mon(m); s.wait(10)
        s.attack('w', 2)
    return s


def boh():  # boh_loss, container_gone, choose_tip_container_menu
    s = Scen('boh', 'Wizard', 56)
    b = s.wish('bag of holding'); w = s.wish('wand of cancellation')
    n0 = len(s.steps())
    s.k('a' + b)
    s.k('i').esc(1)
    s.k('a' + b).k('i')
    s.k(w + '\r').esc(3)
    s.wish('sack'); s.wish('large box')
    s.k('D').k('A\r').esc(3).k('#tip\n').esc(3)
    return s


def stoning2():  # do_stone_mon, mon_to_stone, theft_petrifies, instapetrify, wielding_corpse
    s = Scen('stoning2', 'Valkyrie', 57)
    g = s.wish('leather gloves'); s.k('W' + g).esc(3)
    c = s.wish('cockatrice corpse'); s.k('w' + c + 'y').esc(3)
    for m in ['jackal', 'gnome lord', 'newt']:
        s.mon(m)
        d = s.adjacent({'jackal': 'd', 'gnome lord': 'G', 'newt': ':'}[m])
        if d: s.k('F' + d).esc(3)
    s.mon('nymph'); s.wait(6)
    return s


def summon():  # msummon, demon_talk, dprince, lminion, mon_yells
    s = tough(Scen('summon', 'Valkyrie', 58, align='lawful'))
    for m in ['balrog', 'nalfeshnee', 'pit fiend', 'Ki-rin', 'Angel', 'Asmodeus', 'Dispater']:
        s.mon(m); s.wait(6)
    return s


ALL = [riders, tamefights, youattack, monslow, casters2, dogstarve, potions, eggsit, music, invokes,
       silver, readmisc, armormenus, zaps, gulp, boh, stoning2, summon]

if __name__ == '__main__':
    out = sys.argv[1]
    want = set(sys.argv[2:])
    for f in ALL:
        if want and f.__name__ not in want:
            continue
        try:
            s = f()
            s.k('\x1bi\x1b\x18 \x1b')
            s.save_to(os.path.join(out, f'scen2-{f.__name__}.session.json'))
            print('ok', f.__name__, len(s.moves))
        except Exception as e:
            print('FAIL', f.__name__, type(e).__name__, e)
