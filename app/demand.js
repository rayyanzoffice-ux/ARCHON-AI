// Compare the baseline with every modeled terminal operating at its entered rate.
// Fixed path superposition. No pressure balancing, loop solver or code sizing.
export function demand(study, network, routes) {
  const { a, panels, circuits, water, drains } = study;
  const drop = (metres, amps, area) => (2 * 0.0175 * metres * amps) / area;
  for (const panel of panels) {
    const feeder = routes.find(
      (x) => x.kind === "Panel feeder" && x.circuit === panel.id,
    );
    panel.amps = panel.w / a.volts;
    panel.drop = drop(feeder.length, panel.amps, a.feederArea);
    feeder.power = {
      amps: panel.amps,
      feed: panel.drop,
      branch: 0,
      pct: (panel.drop * 100) / a.volts,
    };
  }
  for (const circuit of circuits) {
    const feed = panels.find((x) => x.id === circuit.panel).drop;
    const branch = drop(circuit.longest, circuit.amps, a.branchArea);
    const pct = ((feed + branch) * 100) / a.volts;
    circuit.power = { feed, branch, pct, amps: circuit.amps };
    for (const route of circuit.items) route.power = circuit.power;
  }
  for (const r of [...water, ...drains])
    r.demand = {
      flow: 0,
      loss: 0,
      speed: 0,
      conflict: !r.connected,
      parts: [],
    };
  for (const edge of network.edges) {
    if (!edge.users) continue;
    const waterPipe = ["water", "hot"].includes(edge.system);
    const rate = waterPipe
      ? a.flow
      : edge.system === "storm"
        ? a.rainFlow
        : a.waste;
    const flow = edge.count * rate;
    const diameter = (waterPipe ? a.bore : a.drainBore) / 1000;
    const speed = (4 * flow) / 1000 / (Math.PI * diameter ** 2);
    const loss = waterPipe
      ? (((a.friction * edge.length) / diameter) * speed ** 2) / 2
      : 0;
    edge.load = { flow, speed, loss };
    for (const route of edge.users) {
      const d = route.demand;
      d.conflict ||= edge.opposed;
      d.flow = Math.max(d.flow, flow);
      d.speed = Math.max(d.speed, speed);
      d.loss += loss;
      d.parts.push({ id: edge.id, flow, length: edge.length, loss });
    }
    delete edge.users;
  }
  for (const r of water)
    r.demand.residual = a.pressure - 9.81 * r.hydro.rise - r.demand.loss;
  for (const r of drains) {
    const d = r.demand;
    d.targetFall = r.gravity.horizontal * study.slope;
  }
  for (const r of routes) {
    const d = r.demand;
    r.stress = d?.conflict
      ? "Check network direction or continuity"
      : r.power?.pct > a.drop
        ? "Combined drop exceeds budget"
        : r.hydro && d.residual <= 0
          ? "Nonpositive pressure at full demand"
          : r.gravity && d.speed > a.speed
            ? "Full-area speed exceeds input"
            : "";
  }
  study.stress = routes.filter((x) => x.stress);
}
