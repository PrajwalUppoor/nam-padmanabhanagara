import { useFrame, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { beginFrameInput, initGameInput, destroyGameInput } from "@/game/input";

/** Polls input once per frame before other systems (viber3d GameLoop pattern). */
export default function InputFrame() {
  const { gl } = useThree();

  useEffect(() => {
    initGameInput(gl.domElement);
    return () => destroyGameInput();
  }, [gl]);

  useFrame(() => {
    beginFrameInput();
  }, -1); // run before everything else

  return null;
}
