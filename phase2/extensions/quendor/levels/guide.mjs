// The branch's two readable documents.  Both use the host's novel-style
// passage window; both the guide and the leaflet remain, as novels do.

import { LEAFLET } from './white_house.mjs';

export const GUIDE = `A VISITOR'S GUIDE TO THE COLOSSAL CAVE
and Other Wonders of Quendor
Published by the Frobozz Magic Cave Company
(Price: 3 zorkmids.)

COLOSSAL CAVE IS OPEN TO REGULAR ADVENTURERS AT THE FOLLOWING HOURS:

          MON - FRI:   0:00 TO  8:00
                      18:00 TO 24:00
          SAT - SUN:  OPEN ALL DAY
          HOLIDAYS:   OPEN ALL DAY

THE STONE GUARDIANS

When company miners struck a block of Flathead granite too large to bring
up the shaft, the Company sent for the sculptor Tavi Horlick. Horlick
went down into the Colossal Cave with a mallet and a pair of calipers.
When the work was done, two enormous stone figures stood facing one
another across the passage. The Company is pleased to report that
construction was completed on schedule and with the loss of only
eleven laborers.

Asked about the statues, Horlick replied: "Nothing can ever come
between those twin monsters." Scholars still argue whether the sculptor
was boasting or warning. The Guardians move as one, each the mirror of
the other, and they see everything, except, perhaps, themselves.

THE MIRROR BOX

At the western end of the Cave stands the chamber Horlick used while
carving the Guardians. The miners cut a groove so the sculptor could
slide a mirrored wall into view, then out again. From the same spot,
Horlick could see first the reflection of one Guardian's hand, then
the hand of the other. Even the creases across the knuckles match.

The chamber's walls may still be turned to mirror or plain stone by
the mechanisms concealed within. Visitors are reminded that the Guardians
do not appreciate being stared at. No visitor has ever lodged a second
complaint.

NEXT SEASON'S GROUP TOURS

Parties will assemble at the Colossal Cave for a viewing of the
Guardians, then visit the following sights:

  * The Imperial Quarry, where the stonecutters can move a block of
    several tons on the level. Please stand clear of the pits.
  * The dam, the marvel of the Imperial Water Works. Admire the
    control panel. Do not touch the buttons.
  * The Forest Clearing, with one particularly large tree with some
    low branches.

All group tours must be booked in advance. Applications must reach the
Frobozz Magic Cave Company with the preferred date, the number in the
party, and a Liability Release signed by each visitor before entry.
Visitors must supply their own lamps. The Company accepts no
responsibility for visitors eaten by grues. These sights are inspired by
Zork (c) 1980-1982 Infocom Inc., released by Microsoft Corporation under
the MIT license, and Colossal Cave Adventure by Crowther and Woods,
revised and released by Eric S. Raymond under the BSD license. Read the
help (? menu) for full license text. Visitors proceed at their own risk
and must obey all posted signage, stay clear of twisty passages, and
refrain from feeding the Guardians. No refunds.

FrobozzCo Publications: "The last word in fine print."`;

async function onObjectUsed(api, item) {
    if (item.how !== 'read') return false;
    if (item.type === 'quendor:visitor_guide') {
        await api.passage(GUIDE);
        return true;
    }
    if (item.type === 'quendor:leaflet') {
        await api.passage(LEAFLET);
        return true;
    }
    return false;
}

export function installGuide(api) {
    api.on('object_used', item => onObjectUsed(api, item));
}

export const internals = Object.freeze({ onObjectUsed });
