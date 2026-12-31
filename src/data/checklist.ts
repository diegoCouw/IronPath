export const SEED_CHECKLIST: { id: string; group: string; label: string }[] = [
  ['Schouders', ['Linkerschouder', 'Rechterschouder']],
  ['Armen', ['Linkerelleboog', 'Rechterelleboog', 'Linkerpols', 'Rechterpols']],
  ['Rug en bovenlichaam', ['Nek', 'Bovenrug', 'Onderrug']],
  ['Benen', ['Linkerheup', 'Rechterheup', 'Linkerknie', 'Rechterknie', 'Linkerenkel', 'Rechterenkel', 'Linkervoet', 'Rechtervoet']],
].flatMap(([group, labels]) => (labels as string[]).map((label) => ({ id: `std-${label.toLowerCase()}`, group: group as string, label })))

export const CUSTOM_GROUP = 'Eigen items'
