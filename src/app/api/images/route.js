import { NextResponse } from "next/server";

// Proxy images from the backend Flask server
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const imageName = searchParams.get("name");

    if (!imageName) {
      return NextResponse.json(
        { error: "Image name parameter is required" },
        { status: 400 },
      );
    }

    // Fetch image from backend Flask server (now on port 5000)
    const backendUrl = `http://127.0.0.1:5000/images/${imageName}`;
    const backendResponse = await fetch(backendUrl);

    if (!backendResponse.ok) {
      return NextResponse.json(
        { error: "Image not found" },
        { status: 404 },
      );
    }

    // Get the image data
    const imageBuffer = await backendResponse.arrayBuffer();
    const contentType = backendResponse.headers.get("content-type") || "image/png";

    // Return the image with proper headers
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Error fetching image:", error);
    return NextResponse.json(
      { error: "Failed to fetch image", details: error.message },
      { status: 500 },
    );
  }
}




