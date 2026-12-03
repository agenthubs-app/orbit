import { NextResponse } from "next/server";
import { resolveAuthenticatedApiActor } from "../../../../_shared/authenticated-actor";
import { readRecordAttendeeContactLive } from "../../../../../../features/events/journey/record-attendee-contact-live";
import { AppError,getHttpStatusForAppErrorCode } from "../../../../../../shared/errors/app-error";
import { failure,success } from "../../../../../../shared/api/envelope";
import { recordListQuery } from "../../../../../../features/events/journey/venue-record-reader";
import { readVenueRecordLive } from "../../../../../../features/events/journey/venue-record-live";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const actor=await resolveAuthenticatedApiActor();
 if(!actor)return NextResponse.json(failure(new AppError("UNAUTHORIZED","Authentication required")),{status:401});
 const search=new URL(request.url).searchParams;
 const attendeeId=search.get("attendeeId");
 if(attendeeId!==null&&(!attendeeId.trim()||attendeeId.length>500))return NextResponse.json(failure(new AppError("VALIDATION_ERROR","Attendee required")),{status:400});
 if(attendeeId===null){
  const parsed=recordListQuery.safeParse(Object.fromEntries(search));
  if(!parsed.success)return NextResponse.json(failure(new AppError("VALIDATION_ERROR","Invalid record query")),{status:400});
  try {const {id}=await params;const record=await readVenueRecordLive(actor.id,id,parsed.data,search.get("language")??(/(?:^|;\s*)orbit-lang=(ja|zh|en)(?:;|$)/u.exec(request.headers.get("cookie")??"")?.[1]??"ja"));return NextResponse.json(success(parsed.data.context==="1"?record:record.recordRoster));}
  catch(error){const e=error instanceof AppError?error:new AppError("SERVICE_UNAVAILABLE","Record unavailable");return NextResponse.json(failure(e),{status:getHttpStatusForAppErrorCode(e.code)});}
 }
 try {const {id}=await params;return NextResponse.json(success(await readRecordAttendeeContactLive(actor.id,id,attendeeId)));}
 catch(error){const e=error instanceof AppError?error:new AppError("SERVICE_UNAVAILABLE","Record unavailable");return NextResponse.json(failure(e),{status:getHttpStatusForAppErrorCode(e.code)});}
}
