export interface ResponseData {
  success: boolean;
  data?: any;
  error?: string;
}

export interface UploadsResponseData {
  data: {
    dir: string;
    files: string[];
  }[];
}

export interface Settings {
  zoom: number;
}
