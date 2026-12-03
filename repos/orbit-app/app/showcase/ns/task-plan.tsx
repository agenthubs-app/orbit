import {Redirect,useLocalSearchParams} from 'expo-router';
import {nsTaskPlanFixture,nsTaskPlanEdit,nsPlanTypeDesignFixture,NS_PLAN_TYPE_DESIGN_RECORD,NS_PLAN_TYPE_DESIGN_PROPOSE,nsTaskPlanDoneFixture} from '../../../fixtures/ns-task-plan-mobile';
import {showcaseEnabled} from '../../../src/components/ui/showcase';
import {NsTaskPlanView,type PlanViewActions} from '../../../src/ns/pages/task-plan/NsTaskPlanView';
import type {NsPlanOverlay} from '../../../src/ns/pages/task-plan/ns-task-plan-model';
import {NsPlanTypeView,type TypeActions} from '../../../src/ns/pages/task-plan/NsPlanTypeView';
import {NsPlanRecordView,NsPlanProposalView} from '../../../src/ns/pages/task-plan/NsPlanTypeForms';
import {NsPlanDoneView} from '../../../src/ns/pages/task-plan/NsPlanDoneView';
const noop=()=>{};const actions:PlanViewActions={back:noop,newGoal:noop,type:noop,action:noop,decide:noop,overlay:noop,switchGoal:noop,legacy:noop,done:noop,manual:noop,review:noop,achieve:noop,copy:noop,regenerate:noop,note:noop,saveGoal:noop,retry:noop};
export default function NsTaskPlanShowcase(){const {board,y}=useLocalSearchParams<{board?:string;y?:string}>(),n=Number(board)||24,vm=nsTaskPlanFixture(n),overlay=({25:'prep',26:'switch',27:'edit',28:'review',29:'used',30:'achieve'} as Record<number,NsPlanOverlay>)[n]??null;
 if(!showcaseEnabled())return <Redirect href="/"/>;
 if(n===31)return <NsPlanDoneView data={nsTaskPlanDoneFixture()} selected={nsTaskPlanDoneFixture().candidates[0]!.goalText} onSelect={noop} onBack={noop} onGo={noop} onPast={noop} initialOffset={Number(y)||0} ownTabBar/>;
 const typeData=nsPlanTypeDesignFixture(n===33?'none':'in'),ta:TypeActions={back:noop,record:noop,menu:noop,pick:noop,award:noop,propose:noop,event:noop,intro:noop,skip:noop,unskip:noop,close:noop};
 if(n===34)return <NsPlanRecordView data={typeData} form={{mode:'network',query:NS_PLAN_TYPE_DESIGN_RECORD.query,name:'',selected:NS_PLAN_TYPE_DESIGN_RECORD.selected,day:'today',date:'',results:NS_PLAN_TYPE_DESIGN_RECORD.results}} onChange={noop} onBack={noop} onSubmit={noop} onPickDate={noop} designOnly/>;
 if(n===35)return <NsPlanProposalView data={typeData} person={typeData.candidates[3]!} form={NS_PLAN_TYPE_DESIGN_PROPOSE} onSlot={noop} onSubject={noop} onBack={noop} onCopy={noop} onMail={noop} designOnly initialOffset={Number(y)||0}/>;
 if(n===32||n===33||n===36)return <NsPlanTypeView data={typeData} actions={ta} selected={n===32?['c4']:[]} overlay={n===36?'skip':null} initialOffset={Number(y)||0} ownTabBar/>;
 return <NsTaskPlanView vm={vm} actions={actions} overlay={overlay} prep={overlay==='prep'?vm.plan?.actions.find(a=>a.prep)?.prep??null:null} edit={nsTaskPlanEdit} designOnly initialOffset={Number(y)||0} ownTabBar/>;
}
