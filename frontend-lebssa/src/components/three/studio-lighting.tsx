import { Environment, Lightformer } from "@react-three/drei";

/**
 * Éclairage de studio entièrement procédural (aucun HDRI à télécharger) :
 * lumière clé chaude, contre-jour signal, remplissage froid et environnement
 * calculé une seule fois (`frames={1}`) pour un coût GPU minimal.
 */
export function StudioLighting({
  accent = "#ff3d00",
  intensity = 1,
}: {
  accent?: string;
  intensity?: number;
}) {
  return (
    <>
      <ambientLight intensity={0.22 * intensity} />
      {/* Clé chaude, en haut à droite */}
      <directionalLight position={[3, 4, 4.5]} intensity={1.85 * intensity} color="#fff3e4" />
      {/* Contre-jour couleur signal, derrière à gauche */}
      <directionalLight position={[-4.5, 1.5, -3]} intensity={4.2 * intensity} color={accent} />
      {/* Remplissage froid très bas pour décoller les ombres */}
      <directionalLight position={[-3, -1.5, 3]} intensity={0.45 * intensity} color="#9db4ff" />
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={5}
          color="#fff6ea"
          position={[0, 4, 2]}
          scale={[8, 2.5, 1]}
          rotation-x={Math.PI / 2.4}
        />
        <Lightformer
          form="rect"
          intensity={7}
          color={accent}
          position={[-5, 0.5, -1]}
          scale={[3, 7, 1]}
          rotation-y={Math.PI / 2}
        />
        <Lightformer form="ring" intensity={2.2} color="#a9bcff" position={[5, 1.5, 2]} scale={2.2} />
        <Lightformer
          form="rect"
          intensity={0.5}
          color="#ffffff"
          position={[0, -3, 0]}
          scale={[10, 4, 1]}
          rotation-x={-Math.PI / 2}
        />
      </Environment>
    </>
  );
}
