import {Redirect,useLocalSearchParams} from 'expo-router';
import {showcaseEnabled} from '../../../src/components/ui/showcase';
import {NsPlanReviewView} from '../../../src/ns/pages/task-plan-flow/NsPlanReviewView';
import {nsPlanReviewFixture,nsPlanReviewFixtureActions} from '../../../fixtures/ns-task-plan-review-mobile';
export default function NsPlanReviewShowcase(){const p=useLocalSearchParams<{board?:string;y?:string}>();if(!showcaseEnabled())return <Redirect href="/task"/>;return <NsPlanReviewView vm={nsPlanReviewFixture(Number(p.board??58))} actions={nsPlanReviewFixtureActions} initialOffset={Number(p.y??0)} designOnly/>;}
