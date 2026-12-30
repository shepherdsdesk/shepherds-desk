import {defineConfig} from "vite";
export default defineConfig({base:"./",build:{rollupOptions:{output:{manualChunks(id){
 if(id.includes("node_modules")){if(id.includes("@firebase/firestore")||id.includes("firebase/firestore"))return "firestore";
 if(id.includes("@firebase/auth")||id.includes("firebase/auth"))return "firebase-auth";
 if(id.includes("@firebase")||id.includes("/firebase/"))return "firebase-core";
 if(id.includes("react-dom")||id.includes("/react/")||id.includes("/scheduler/"))return "react";
 if(id.includes("lucide-react"))return "icons";}
}}}}});
