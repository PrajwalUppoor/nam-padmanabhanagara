/* @refresh skip */
/** Browser fixture: real phone/stores/input under the game's non-interactive HUD parent. */
import { createRoot } from 'react-dom/client';
import { GamePhone } from '../src/components/GamePhone';
import { useMissionStore } from '../src/state/missionStore';
import { STARTER_MISSIONS } from '../src/game/missions';
import { beginFrameInput, getFrameInput, initGameInput } from '../src/game/input';
useMissionStore.getState().startMission({...STARTER_MISSIONS[0],objectives:STARTER_MISSIONS[0].objectives.map(objective=>({...objective}))});
initGameInput(document.querySelector('canvas')!);
(window as any).__PHONE_INPUT__=()=>{beginFrameInput();return getFrameInput();};
createRoot(document.getElementById('root')!).render(<div style={{pointerEvents:'none'}}><GamePhone/></div>);
