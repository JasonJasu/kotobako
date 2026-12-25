// What kind of file this is. Until December 2026 Kotobako was called Kotoba, and wrote that name in its files.
export const isBackup = (data: any) => data?.app === "kotobako" || data?.app === "kotoba";
export const isDeckFile = (data: any) => data?.app === "kotobako-deck" || data?.app === "kotoba-deck";
