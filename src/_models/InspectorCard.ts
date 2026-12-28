/*
   The cards the inspector can show. One ordered list of ids replaces the eight
   independent `show*` booleans the info panel used to keep, which is what lets
   a reader's choice of cards travel between views instead of belonging to the
   detail view alone.
*/
// about the category being looked at, rather than one of its photos
export const InspectorCardCategoryDetails = "categoryDetails";
export const InspectorCardCategorySharing = "categorySharing";
export const InspectorCardComments = "comments";
export const InspectorCardExif = "exif";
export const InspectorCardEffects = "effects";
export const InspectorCardHistogram = "histogram";
export const InspectorCardMinimap = "minimap";
export const InspectorCardMetadata = "metadata";
export const InspectorCardPlaceCovers = "placeCovers";
export const InspectorCardAccess = "access";
export const InspectorCardWhere = "where";
export const InspectorCardWho = "who";

export type InspectorCardIdType =
    | typeof InspectorCardCategoryDetails
    | typeof InspectorCardCategorySharing
    | typeof InspectorCardComments
    | typeof InspectorCardExif
    | typeof InspectorCardEffects
    | typeof InspectorCardHistogram
    | typeof InspectorCardMinimap
    | typeof InspectorCardMetadata
    | typeof InspectorCardPlaceCovers
    | typeof InspectorCardAccess
    | typeof InspectorCardWhere
    | typeof InspectorCardWho;

// the order the sidebar declares them in today, which the migration preserves
export const allInspectorCards: InspectorCardIdType[] = [
    InspectorCardCategoryDetails,
    InspectorCardCategorySharing,
    InspectorCardComments,
    InspectorCardExif,
    InspectorCardEffects,
    InspectorCardHistogram,
    InspectorCardMinimap,
    InspectorCardMetadata,
    InspectorCardPlaceCovers,
    InspectorCardWhere,
    InspectorCardWho,
    InspectorCardAccess
];

export const defaultInspectorCards: InspectorCardIdType[] = [
    InspectorCardCategoryDetails,
    InspectorCardCategorySharing,
    InspectorCardComments
];

export const isInspectorCardId = (value: unknown): value is InspectorCardIdType =>
    typeof value === "string" && (allInspectorCards as string[]).includes(value);
