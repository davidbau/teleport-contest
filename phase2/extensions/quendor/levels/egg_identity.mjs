export const EGG_ARTIFACT = 'quendor:egg_artifact';
export const isArtifactEgg = item => item.artifact === EGG_ARTIFACT;

// The remembered object ID also identifies the egg inside nested containers.
export function packedEggOid(api) {
    const oid = api.state.get('clockwork_oid');
    const hero = api.hero(oid);
    const direct = hero.inventory.find(isArtifactEgg);
    if (direct) return direct.oid;
    return hero.carries && api.state.get('clockwork_form') === 'egg' ? oid : null;
}
