import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { MediaWithGps } from "../models/MediaWithGps";
import { IMediaService } from "./IMediaService";
import { Redirect } from "./_navigation";

export interface IMapsMediaService extends IMediaService {
    isReady: () => boolean;
    // onto the first photo with a location when none is open - see missingMediaRedirect
    firstMediaRedirect: () => Redirect | undefined;
    mediaWithGps: () => MediaWithGps[];
    activeMediaGps: () => GpsCoordinate | undefined;
    preferredGpsLocation: (mediaWithGps: MediaWithGps | undefined) => GpsCoordinate | undefined;
}
