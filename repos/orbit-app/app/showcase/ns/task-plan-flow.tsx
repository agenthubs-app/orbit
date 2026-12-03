import {Redirect,useLocalSearchParams} from 'expo-router';
import {showcaseEnabled} from '../../../src/components/ui/showcase';
import {NsPlanFlowView} from '../../../src/ns/pages/task-plan-flow/NsPlanFlowView';
import {nsPlanFlowFixture,nsPlanFlowFixtureActions} from '../../../fixtures/ns-task-plan-flow-mobile';
export default function NsPlanFlowShowcase(){const p=useLocalSearchParams<{board?:string;y?:string}>();if(!showcaseEnabled())return <Redirect href="/task"/>;return <NsPlanFlowView vm={nsPlanFlowFixture(Number(p.board??37))} actions={nsPlanFlowFixtureActions} initialOffset={Number(p.y??0)} designOnly/>;}
