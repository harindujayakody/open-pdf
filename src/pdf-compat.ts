// WebView 109 and iOS 16 lack these APIs used by PDF.js on both threads.
import "core-js/modules/es.promise.with-resolvers.js";
import "core-js/modules/es.array.to-spliced.js";
import "core-js/modules/es.array-buffer.transfer-to-fixed-length.js";
import "core-js/modules/es.set.difference.v2.js";
import "core-js/modules/es.set.intersection.v2.js";
