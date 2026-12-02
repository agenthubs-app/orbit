import { NextResponse } from "next/server";
import { resolveAuthenticatedApiActor } from "../../../../_shared/authenticated-actor";
import { readRecordAttendeeContactLive } from "../../../../../../features/events/journey/record-attendee-contact-live";
import { AppError,getHttpStatusForAppErrorCode } from "../../../../../../shared/errors/app-error";
import { failure,success } from "../../../../../../shared/api/envelope";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const actor=await resolveAuthenticatedApiActor();
 if(!actor)return NextResponse.json(failure(new AppError("UNAUTHORIZED","Authentication required")),{status:401});
 const attendeeId=new URL(request.url).searchParams.get("attendeeId")??"";
 if(!attendeeId.trim()||attendeeId.length>500)return NextResponse.json(failure(new AppError("VALIDATION_ERROR","Attendee required")),{status:400});
 try {const {id}=await params;return NextResponse.json(success(await readRecordAttendeeContactLive(actor.id,id,attendeeId)));}
 catch(error){const e=error instanceof AppError?error:new AppError("SERVICE_UNAVAILABLE","Record unavailable");return NextResponse.json(failure(e),{status:getHttpStatusForAppErrorCode(e.code)});}
}
