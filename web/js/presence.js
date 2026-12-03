// Compare two real presence snapshots; never invent devices.
export function diffPresence(previous, current, ownId) {
  const before = new Set((previous || []).map(device => device.id));
  const after = new Set((current || []).map(device => device.id));
  return {
    joined: (current || []).filter(device => device.id !== ownId && !before.has(device.id)),
    left: (previous || []).filter(device => device.id !== ownId && !after.has(device.id)),
  };
}
