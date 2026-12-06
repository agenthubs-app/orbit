import {Redirect,useLocalSearchParams} from 'expo-router';
import {showcaseEnabled} from '../../../src/components/ui/showcase';
import {NsPlanEditView} from '../../../src/ns/pages/task-plan-flow/NsPlanEditView';
import {nsPlanEditFixture,nsPlanEditFixtureActions} from '../../../fixtures/ns-task-plan-edit-mobile';
export default function NsPlanEditShowcase(){const p=useLocalSearchParams<{board?:string;y?:string}>();if(!showcaseEnabled())return <Redirect href="/task"/>;return <NsPlanEditView vm={nsPlanEditFixture(Number(p.board??62))} actions={nsPlanEditFixtureActions} initialOffset={Number(p.y??0)} designOnly/>;}
