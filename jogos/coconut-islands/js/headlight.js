// Jet ski lamp, lit from dusk to dawn while ridden. A spot light for lit materials; the sea shader draws its own beam.
const HEADLIGHT = {
  pos: HEADLIGHT_POS,   // jet ski local, lamp mesh in jetskimodel
  aim: new THREE.Vector3(0, -1.2, -20),   // jet ski local target
  intensity: 60,
  range: 90,            // m
  angle: 0.42,          // rad, half cone
};

// Always in the scene, off at intensity 0: adding or removing a light recompiles every material.
const headlight = new THREE.SpotLight('#fff2d6', 0, HEADLIGHT.range, HEADLIGHT.angle, 0.45, 1.2);
headlight.position.copy(HEADLIGHT.pos);
headlight.target.position.copy(HEADLIGHT.aim);
jetski.group.add(headlight, headlight.target);

const _hlP = new THREE.Vector3(), _hlT = new THREE.Vector3();

function updateHeadlight() {
  const on = jetski.ridden ? Math.min(1, daylight.night * 1.5) : 0;
  headlight.intensity = HEADLIGHT.intensity * on;
  oceanUniforms.lampOn.value = on;
  updateJetskiModelLamp(on);
  if (on <= 0) return;
  headlight.getWorldPosition(_hlP);
  headlight.target.getWorldPosition(_hlT);
  oceanUniforms.lampPos.value.copy(_hlP);
  oceanUniforms.lampDir.value.copy(_hlT).sub(_hlP).normalize();
}
