/*! TwinHome · createTrackCurtain / straightRailHardware / track · Three.js supplied by the room */
var CET_TWINHOME_CURTAINS = (function(exports, three) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	//#region ../../../vscode project/平行家01/TwinHome-collab/frontend/src/features/floorplan/cadArcSurface.ts
	function cadFacePoint(face, t) {
		if ("x0" in face) return {
			x: face.x0 + (face.x1 - face.x0) * t,
			z: face.z0 + (face.z1 - face.z0) * t
		};
		const angle = face.start + face.sweep * t;
		return {
			x: face.cx + face.r * Math.cos(angle),
			z: face.cz + face.r * Math.sin(angle)
		};
	}
	//#endregion
	//#region ../../../vscode project/平行家01/TwinHome-collab/frontend/src/engine/curtains/track.ts
	const finite = (number) => typeof number === "number" && Number.isFinite(number);
	const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
	const segmentLength = (face) => "r" in face ? face.r * Math.abs(face.sweep) : Math.hypot(face.x1 - face.x0, face.z1 - face.z0);
	function readSegment(value) {
		if (!value || typeof value !== "object") return;
		const spec = value;
		if (spec.kind === "line") {
			const { x0, z0, x1, z1 } = spec;
			if (finite(x0) && finite(z0) && finite(x1) && finite(z1)) return {
				kind: "line",
				x0,
				z0,
				x1,
				z1
			};
			return;
		}
		const { cx, cz, r, start, sweep } = spec;
		if (finite(cx) && finite(cz) && finite(r) && r > 0 && finite(start) && finite(sweep) && Math.abs(sweep) <= Math.PI * 2 + 1e-8) return {
			cx,
			cz,
			r,
			start,
			sweep
		};
	}
	/** Reads a straight track, survey arc or contiguous path. */
	function readCurtainTrack(value) {
		if (!value || typeof value !== "object") return;
		if (!("segments" in value)) {
			const face = readSegment(value);
			if (face) {
				const length = segmentLength(face);
				if (Number.isFinite(length) && length >= .05) return face;
			}
			return;
		}
		if (!Array.isArray(value.segments) || value.segments.length < 2 || value.segments.length > 16) return;
		const segments = [];
		for (const entry of value.segments) {
			const face = readSegment(entry);
			if (!face) return;
			const length = segmentLength(face);
			if (!Number.isFinite(length) || length < .005) return;
			const previous = segments.at(-1);
			if (previous && distance(cadFacePoint(previous, 1), cadFacePoint(face, 0)) > .001) return;
			segments.push(face);
		}
		const length = curtainTrackLength({ segments });
		return Number.isFinite(length) && length >= .05 ? { segments } : void 0;
	}
	function curtainTrackLength(track) {
		return "segments" in track ? track.segments.reduce((sum, face) => sum + segmentLength(face), 0) : segmentLength(track);
	}
	/** Signed straight-rail mounting distance to a nearby wall. */
	function readCurtainWallOffset(value) {
		if (finite(value) && Math.abs(value) >= .015 && Math.abs(value) <= .35) return value;
	}
	/** Samples distance along the rail. The side of the normal stays consistent at line/arc joins. */
	function createCurtainTrackSampler(track) {
		const faces = "segments" in track ? track.segments : [track];
		let length = 0;
		const spans = faces.map((face) => {
			const start = length;
			length += segmentLength(face);
			return {
				face,
				start,
				end: length
			};
		});
		const arcs = faces.filter((face) => "r" in face);
		const side = Math.sign(arcs[0]?.sweep ?? 1);
		const origin = "r" in track ? {
			x: track.cx,
			z: track.cz
		} : cadFacePoint(faces[0], 0);
		const minimumRadius = Math.min(...arcs.map((arc) => arc.r));
		function sample(position, radial = 0) {
			const metre = Math.min(length, Math.max(0, position));
			const { face, start, end } = spans.find((span) => metre <= span.end) ?? spans.at(-1);
			const t = (metre - start) / (end - start);
			if ("r" in face) {
				const angle = face.start + face.sweep * t;
				const radius = face.r + radial * Math.sign(face.sweep) * side;
				return {
					x: face.cx - origin.x + radius * Math.cos(angle),
					z: face.cz - origin.z + radius * Math.sin(angle)
				};
			}
			const point = cadFacePoint(face, t);
			const offset = radial * side / (end - start);
			return {
				x: point.x - origin.x + (face.z1 - face.z0) * offset,
				z: point.z - origin.z - (face.x1 - face.x0) * offset
			};
		}
		return {
			length,
			origin,
			minimumRadius,
			sample
		};
	}
	//#endregion
	//#region ../../../vscode project/平行家01/TwinHome-collab/frontend/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js
	/**
	* Merges a set of geometries into a single instance. All geometries must have compatible attributes.
	*
	* @param {Array<BufferGeometry>} geometries - The geometries to merge.
	* @param {boolean} [useGroups=false] - Whether to use groups or not.
	* @return {?BufferGeometry} The merged geometry. Returns `null` if the merge does not succeed.
	*/
	function mergeGeometries(geometries, useGroups = false) {
		const isIndexed = geometries[0].index !== null;
		const attributesUsed = new Set(Object.keys(geometries[0].attributes));
		const morphAttributesUsed = new Set(Object.keys(geometries[0].morphAttributes));
		const attributes = {};
		const morphAttributes = {};
		const morphTargetsRelative = geometries[0].morphTargetsRelative;
		const mergedGeometry = new three.BufferGeometry();
		let offset = 0;
		for (let i = 0; i < geometries.length; ++i) {
			const geometry = geometries[i];
			let attributesCount = 0;
			if (isIndexed !== (geometry.index !== null)) {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.");
				return null;
			}
			for (const name in geometry.attributes) {
				if (!attributesUsed.has(name)) {
					console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". All geometries must have compatible attributes; make sure \"" + name + "\" attribute exists among all geometries, or in none of them.");
					return null;
				}
				if (attributes[name] === void 0) attributes[name] = [];
				attributes[name].push(geometry.attributes[name]);
				attributesCount++;
			}
			if (attributesCount !== attributesUsed.size) {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". Make sure all geometries have the same number of attributes.");
				return null;
			}
			if (morphTargetsRelative !== geometry.morphTargetsRelative) {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". .morphTargetsRelative must be consistent throughout all geometries.");
				return null;
			}
			for (const name in geometry.morphAttributes) {
				if (!morphAttributesUsed.has(name)) {
					console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ".  .morphAttributes must be consistent throughout all geometries.");
					return null;
				}
				if (morphAttributes[name] === void 0) morphAttributes[name] = [];
				morphAttributes[name].push(geometry.morphAttributes[name]);
			}
			if (useGroups) {
				let count;
				if (isIndexed) count = geometry.index.count;
				else if (geometry.attributes.position !== void 0) count = geometry.attributes.position.count;
				else {
					console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". The geometry must have either an index or a position attribute");
					return null;
				}
				mergedGeometry.addGroup(offset, count, i);
				offset += count;
			}
		}
		if (isIndexed) {
			let indexOffset = 0;
			const mergedIndex = [];
			for (let i = 0; i < geometries.length; ++i) {
				const index = geometries[i].index;
				for (let j = 0; j < index.count; ++j) mergedIndex.push(index.getX(j) + indexOffset);
				indexOffset += geometries[i].attributes.position.count;
			}
			mergedGeometry.setIndex(mergedIndex);
		}
		for (const name in attributes) {
			const mergedAttribute = mergeAttributes(attributes[name]);
			if (!mergedAttribute) {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + name + " attribute.");
				return null;
			}
			mergedGeometry.setAttribute(name, mergedAttribute);
		}
		for (const name in morphAttributes) {
			const numMorphTargets = morphAttributes[name][0].length;
			if (numMorphTargets === 0) break;
			mergedGeometry.morphAttributes = mergedGeometry.morphAttributes || {};
			mergedGeometry.morphAttributes[name] = [];
			for (let i = 0; i < numMorphTargets; ++i) {
				const morphAttributesToMerge = [];
				for (let j = 0; j < morphAttributes[name].length; ++j) morphAttributesToMerge.push(morphAttributes[name][j][i]);
				const mergedMorphAttribute = mergeAttributes(morphAttributesToMerge);
				if (!mergedMorphAttribute) {
					console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + name + " morphAttribute.");
					return null;
				}
				mergedGeometry.morphAttributes[name].push(mergedMorphAttribute);
			}
		}
		return mergedGeometry;
	}
	/**
	* Merges a set of attributes into a single instance. All attributes must have compatible properties and types.
	* Instances of {@link InterleavedBufferAttribute} are not supported.
	*
	* @param {Array<BufferAttribute>} attributes - The attributes to merge.
	* @return {?BufferAttribute} The merged attribute. Returns `null` if the merge does not succeed.
	*/
	function mergeAttributes(attributes) {
		let TypedArray;
		let itemSize;
		let normalized;
		let gpuType = -1;
		let arrayLength = 0;
		for (let i = 0; i < attributes.length; ++i) {
			const attribute = attributes[i];
			if (TypedArray === void 0) TypedArray = attribute.array.constructor;
			if (TypedArray !== attribute.array.constructor) {
				console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.");
				return null;
			}
			if (itemSize === void 0) itemSize = attribute.itemSize;
			if (itemSize !== attribute.itemSize) {
				console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.");
				return null;
			}
			if (normalized === void 0) normalized = attribute.normalized;
			if (normalized !== attribute.normalized) {
				console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.");
				return null;
			}
			if (gpuType === -1) gpuType = attribute.gpuType;
			if (gpuType !== attribute.gpuType) {
				console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.");
				return null;
			}
			arrayLength += attribute.count * itemSize;
		}
		const array = new TypedArray(arrayLength);
		const result = new three.BufferAttribute(array, itemSize, normalized);
		let offset = 0;
		for (let i = 0; i < attributes.length; ++i) {
			const attribute = attributes[i];
			if (attribute.isInterleavedBufferAttribute) {
				const tupleOffset = offset / itemSize;
				for (let j = 0, l = attribute.count; j < l; j++) for (let c = 0; c < itemSize; c++) {
					const value = attribute.getComponent(j, c);
					result.setComponent(j + tupleOffset, c, value);
				}
			} else array.set(attribute.array, offset);
			offset += attribute.count * itemSize;
		}
		if (gpuType !== void 0) result.gpuType = gpuType;
		return result;
	}
	//#endregion
	//#region ../../../vscode project/平行家01/TwinHome-collab/frontend/src/features/curtains/curtainState.ts
	const curtainRailDimensionBounds = {
		minThickness: .016,
		maxThickness: .05,
		minWallDistance: .065,
		maxWallDistance: .23
	};
	const styleRailThickness = {
		round: .027,
		square: .032,
		ceiling: .045,
		brass: .03
	};
	function defaultCurtainRailThickness(style = "round") {
		return styleRailThickness[style];
	}
	//#endregion
	//#region ../../../vscode project/平行家01/TwinHome-collab/frontend/src/engine/curtains/straightRailHardware.ts
	const glideFractions = [
		.08,
		.29,
		.5,
		.71,
		.92
	];
	const mountFractions = [
		.1,
		.5,
		.9
	];
	const up = new three.Vector3(0, 1, 0);
	const railTopLimit = .044;
	const railPresets = {
		round: {
			color: 6577233,
			height: .027,
			roughness: .59,
			metalness: .23
		},
		square: {
			color: 4540481,
			height: .022,
			roughness: .72,
			metalness: .22
		},
		ceiling: {
			color: 15789798,
			height: .017,
			roughness: .73,
			metalness: .1
		},
		brass: {
			color: 12425560,
			height: .03,
			roughness: .43,
			metalness: .42
		}
	};
	function resolveStraightRailDimensions(style, defaultCenterHeight, thickness) {
		const nominalWidth = defaultCurtainRailThickness(style);
		const { minThickness, maxThickness } = curtainRailDimensionBounds;
		const width = typeof thickness === "number" && Number.isFinite(thickness) && thickness > 0 ? three.MathUtils.clamp(thickness, minThickness, maxThickness) : nominalWidth;
		const scale = width / nominalWidth;
		const height = railPresets[style].height * scale;
		const preferredCenter = Math.max(defaultCenterHeight, height / 2 + .001);
		return {
			width,
			height,
			scale,
			centerHeight: Math.min(preferredCenter, railTopLimit - height / 2)
		};
	}
	function mergeRailParts(parts) {
		const geometry = mergeGeometries(parts);
		for (const part of parts) part.dispose();
		return geometry;
	}
	function createStraightCurtainRail(path, style, dimensions) {
		const preset = railPresets[style];
		const { width, height, scale, centerHeight } = dimensions;
		const length = path.length;
		const end = path.sample(length);
		const start = path.sample(0);
		const angle = -Math.atan2(end.z - start.z, end.x - start.x);
		const center = path.sample(length / 2);
		const parts = [];
		if (style === "round" || style === "brass") {
			const radius = width / 2;
			parts.push(new three.CylinderGeometry(radius, radius, length, 10, 1, true).rotateZ(-Math.PI / 2));
			for (const side of [-1, 1]) {
				const capLength = style === "brass" ? .011 : .009;
				const capRadius = Math.min(radius + (style === "brass" ? .0035 : .002) * scale, railTopLimit - centerHeight);
				const orientation = -side * Math.PI / 2;
				parts.push(new three.CylinderGeometry(capRadius, capRadius, capLength, 10).rotateZ(orientation).translate(side * (length / 2 + capLength / 2), 0, 0));
				if (style === "brass") parts.push(new three.CylinderGeometry(.0085 * scale, capRadius * .9, .021, 8).rotateZ(orientation).translate(side * (length / 2 + capLength + .0105), 0, 0));
			}
		} else if (style === "square") {
			parts.push(new three.BoxGeometry(length, height, width));
			for (const side of [-1, 1]) {
				const capHeight = Math.min(height + .002 * scale, 2 * (railTopLimit - centerHeight));
				parts.push(new three.BoxGeometry(.006, capHeight, width + .002 * scale).translate(side * (length / 2 + .003), 0, 0));
			}
		} else {
			parts.push(new three.BoxGeometry(length, .006 * scale, width).translate(0, .0055 * scale, 0));
			parts.push(new three.BoxGeometry(length, .011 * scale, .028 * scale).translate(0, -.003 * scale, 0));
		}
		const mesh = new three.Mesh(mergeRailParts(parts).rotateY(angle).translate(center.x, centerHeight, center.z), new three.MeshStandardMaterial({
			color: preset.color,
			roughness: preset.roughness,
			metalness: preset.metalness
		}));
		mesh.userData.railStyle = style;
		mesh.userData.trackLength = length;
		mesh.userData.railThickness = width;
		mesh.userData.endCapCount = style === "ceiling" ? 0 : 2;
		return mesh;
	}
	function buildMounts(path, material, style, dimensions, wallOffset) {
		const ceilingMounted = style === "ceiling";
		const mountingDistance = readCurtainWallOffset(wallOffset);
		if (!ceilingMounted && mountingDistance === void 0) return;
		const hardwareScale = three.MathUtils.clamp(dimensions.scale, .75, 1.35);
		const railHeight = dimensions.centerHeight;
		const offset = mountingDistance ?? 0;
		const mounts = [];
		for (const fraction of mountFractions) {
			const distance = fraction * path.length;
			const onRail = path.sample(distance);
			if (ceilingMounted) {
				const before = path.sample(distance - .01);
				const after = path.sample(distance + .01);
				const angle = -Math.atan2(after.z - before.z, after.x - before.x);
				const clipHeight = Math.min(.006 * hardwareScale, railTopLimit - railHeight - dimensions.height / 2);
				mounts.push(new three.BoxGeometry(.025, clipHeight, .038 * dimensions.scale).rotateY(angle).translate(onRail.x, railHeight + (dimensions.height + clipHeight) / 2, onRail.z));
				continue;
			}
			const onWall = path.sample(distance, offset);
			const towardWall = new three.Vector3(onWall.x - onRail.x, 0, onWall.z - onRail.z).normalize();
			const angle = -Math.atan2(towardWall.z, towardWall.x);
			const height = railHeight - .001;
			const plateThickness = .006;
			const armLength = Math.abs(offset) - plateThickness / 2;
			const plateRadius = Math.min(.02 * hardwareScale, railTopLimit - height);
			const plateHeight = Math.min(.033 * hardwareScale, 2 * (railTopLimit - height));
			const plate = style === "square" ? new three.BoxGeometry(plateThickness, plateHeight, .03 * hardwareScale).rotateY(angle) : new three.CylinderGeometry(plateRadius, plateRadius, plateThickness, 10).applyQuaternion(new three.Quaternion().setFromUnitVectors(up, towardWall));
			plate.translate(onWall.x - towardWall.x * plateThickness / 2, height, onWall.z - towardWall.z * plateThickness / 2);
			const arm = style === "square" ? new three.BoxGeometry(armLength, .01 * hardwareScale, .01 * hardwareScale).rotateY(angle) : new three.CylinderGeometry(.005 * hardwareScale, .006 * hardwareScale, armLength, 6, 1, true).applyQuaternion(new three.Quaternion().setFromUnitVectors(up, towardWall));
			arm.translate(onRail.x + towardWall.x * armLength / 2, height, onRail.z + towardWall.z * armLength / 2);
			mounts.push(arm, plate);
		}
		const mesh = new three.Mesh(mergeRailParts(mounts), material);
		mesh.name = "straight-curtain-brackets";
		mesh.userData.fastenerCount = mountFractions.length;
		mesh.userData.mounting = ceilingMounted ? "ceiling" : "wall";
		if (!ceilingMounted) mesh.userData.wallOffset = offset;
		return mesh;
	}
	function createGlideBatch(source, material, count) {
		const vertexCount = source.attributes.position.count;
		const sourceIndex = source.index;
		const geometry = new three.BufferGeometry();
		const positions = new three.Float32BufferAttribute(vertexCount * count * 3, 3);
		const normals = new three.Float32BufferAttribute(vertexCount * count * 3, 3);
		const indices = new Uint16Array(sourceIndex.count * count);
		for (let part = 0; part < count; part++) for (let index = 0; index < sourceIndex.count; index++) indices[part * sourceIndex.count + index] = part * vertexCount + sourceIndex.getX(index);
		positions.setUsage(three.DynamicDrawUsage);
		normals.setUsage(three.DynamicDrawUsage);
		geometry.setAttribute("position", positions);
		geometry.setAttribute("normal", normals);
		geometry.setIndex(new three.BufferAttribute(indices, 1));
		const mesh = new three.Mesh(geometry, material);
		mesh.name = "straight-curtain-glides";
		mesh.userData.fastenerCount = count;
		return {
			mesh,
			positions,
			normals
		};
	}
	function createStraightRailHardware(path, material, style, dimensions, wallOffset) {
		const cylinder = new three.CylinderGeometry(.0028, .0028, 1, 5, 1, true);
		const glides = createGlideBatch(cylinder, material, glideFractions.length * 2);
		const center = path.sample(path.length / 2);
		glides.mesh.geometry.boundingSphere = new three.Sphere(new three.Vector3(center.x, dimensions.centerHeight, center.z), Math.hypot(path.length / 2, .19));
		const glideHeight = Math.max(.003, dimensions.centerHeight - dimensions.height / 2 + .004);
		const start = new three.Vector3();
		const end = new three.Vector3();
		const centerPoint = new three.Vector3();
		const direction = new three.Vector3();
		const scale = new three.Vector3();
		const rotation = new three.Quaternion();
		const transform = new three.Matrix4();
		const normalTransform = new three.Matrix3();
		const vertex = new three.Vector3();
		const normal = new three.Vector3();
		const sourcePositions = cylinder.attributes.position;
		const sourceNormals = cylinder.attributes.normal;
		function connect(index) {
			direction.subVectors(end, start);
			const length = direction.length();
			centerPoint.copy(start).addScaledVector(direction, .5);
			rotation.setFromUnitVectors(up, direction.multiplyScalar(1 / length));
			scale.set(1, length, 1);
			transform.compose(centerPoint, rotation, scale);
			normalTransform.getNormalMatrix(transform);
			const offset = index * sourcePositions.count;
			for (let i = 0; i < sourcePositions.count; i++) {
				vertex.fromBufferAttribute(sourcePositions, i).applyMatrix4(transform);
				normal.fromBufferAttribute(sourceNormals, i).applyNormalMatrix(normalTransform);
				glides.positions.setXYZ(offset + i, vertex.x, vertex.y, vertex.z);
				glides.normals.setXYZ(offset + i, normal.x, normal.y, normal.z);
			}
		}
		function updateGlides(panel, half, span, columns, readClothTop) {
			const side = panel === 0 ? -1 : 1;
			glideFractions.forEach((fraction, slot) => {
				const column = Math.round(columns * fraction);
				const onRail = path.sample(path.length / 2 + side * (half - span * column / columns));
				start.set(onRail.x, glideHeight, onRail.z);
				readClothTop(column, end);
				connect(panel * glideFractions.length + slot);
			});
			glides.positions.needsUpdate = true;
			glides.normals.needsUpdate = true;
		}
		const brackets = buildMounts(path, material, style, dimensions, wallOffset);
		return {
			glides: glides.mesh,
			brackets,
			updateGlides,
			dispose() {
				glides.mesh.geometry.dispose();
				brackets?.geometry.dispose();
				cylinder.dispose();
			}
		};
	}
	//#endregion
	//#region ../../../vscode project/平行家01/TwinHome-collab/frontend/src/engine/curtains/index.ts
	const turn = Math.PI * 2;
	const railHeight = .016;
	const curvedRailRadius = .008;
	const clamp = three.MathUtils.clamp;
	const foldProfiles = {
		wave: {
			rows: [
				0,
				.22,
				.68,
				1
			],
			compactRows: [
				0,
				.6,
				1
			],
			folds: 5,
			headingDepth: .61,
			hemDepth: .92,
			headingCrest: .15,
			hemCrest: .08,
			drift: .02,
			hemRipple: 1
		},
		pinch: {
			rows: [
				0,
				.45,
				.86,
				1
			],
			compactRows: [
				0,
				.86,
				1
			],
			folds: 5,
			headingDepth: .34,
			hemDepth: 1.1,
			headingCrest: .65,
			hemCrest: .22,
			drift: .033,
			hemRipple: .55
		},
		sheer: {
			rows: [
				0,
				.28,
				.76,
				1
			],
			compactRows: [
				0,
				.72,
				1
			],
			folds: 7,
			headingDepth: .4,
			hemDepth: .53,
			headingCrest: .24,
			hemCrest: .06,
			drift: .03,
			hemRipple: 1.25
		}
	};
	function buildFabricGeometry(columns, rowCount) {
		const geometry = new three.BufferGeometry();
		const vertexCount = (columns + 1) * rowCount;
		const positions = new three.Float32BufferAttribute(vertexCount * 3, 3);
		const uv = new three.Float32BufferAttribute(vertexCount * 2, 2);
		positions.setUsage(three.DynamicDrawUsage);
		uv.setUsage(three.DynamicDrawUsage);
		const indices = [];
		for (let column = 0; column < columns; column++) for (let row = 0; row < rowCount - 1; row++) {
			const a = column * rowCount + row;
			const b = a + rowCount;
			indices.push(a, b, a + 1, a + 1, b, b + 1);
		}
		geometry.setAttribute("position", positions);
		geometry.setAttribute("uv", uv);
		geometry.setIndex(indices);
		return {
			geometry,
			positions,
			uv
		};
	}
	function sampleFold(style, side, columns, rowCount, uv) {
		const profile = foldProfiles[style];
		const rows = rowCount === 3 ? profile.compactRows : profile.rows;
		const samplesPerFold = style === "sheer" ? 3.25 : 4;
		const folds = Math.min(profile.folds, Math.floor(columns / samplesPerFold));
		const samples = [];
		for (let column = 0; column <= columns; column++) {
			const u = column / columns;
			const edge = Math.sin(Math.PI * u);
			const spacing = .028 * Math.sin(turn * u) - .013 * Math.sin(2 * turn * u) + side * edge * (.016 * Math.cos(turn * u) + .005);
			const fullness = .93 + edge * (.14 * Math.sin(2 * turn * u + .5) + side * .09 * Math.cos(turn * u));
			const ripple = profile.hemRipple * .5 * (1 + Math.cos(turn * folds * (u + spacing)));
			for (const v of rows) {
				const drop = 1 - v;
				const flare = style === "pinch" ? Math.sqrt(drop) : drop;
				const drift = drop * edge * profile.drift * Math.sin(turn * u + .65 + side * .52);
				const phase = turn * folds * (u + spacing + drift);
				const crest = three.MathUtils.lerp(profile.headingCrest, profile.hemCrest, drop);
				const depth = (Math.sin(phase) - crest * Math.cos(2 * phase)) / (1 + crest) * fullness * three.MathUtils.lerp(profile.headingDepth, profile.hemDepth, flare);
				const fraction = clamp(u + .015 * edge * drop * Math.cos(2 * turn * u + side * .65), 0, 1);
				const bow = .13 * edge * Math.sin(Math.PI * drop);
				uv.setXY(samples.length, u, v);
				samples.push({
					fraction,
					drop,
					ripple,
					depth,
					bow
				});
			}
		}
		uv.needsUpdate = true;
		return samples;
	}
	function buildCurvedRail(path) {
		class RailCurve extends three.Curve {
			constructor() {
				super();
			}
			getPoint(t, target = new three.Vector3()) {
				const { x, z } = path.sample(t * path.length);
				return target.set(x, railHeight, z);
			}
			getPointAt(t, target) {
				return this.getPoint(t, target);
			}
		}
		const steps = clamp(Math.ceil(path.length / .065), 40, 160);
		return new three.Mesh(new three.TubeGeometry(new RailCurve(), steps, curvedRailRadius, 6), new three.MeshStandardMaterial({
			color: 6905169,
			roughness: .66,
			metalness: .22
		}));
	}
	/** Owns the cloth geometry and materials. The applying scene owns any supplied texture. */
	function createTrackCurtain({ track, state, fabric, foldDepth, parkedWidth, rail, railStyle = "round", railThickness, wallOffset, layerRole }) {
		const validTrack = readCurtainTrack(track);
		if (!validTrack) throw new Error("窗帘轨道参数无效");
		const path = createCurtainTrackSampler(validTrack);
		const trackLength = path.length;
		const straight = "kind" in validTrack;
		const columns = layerRole === "fabric" ? 20 : layerRole === "sheer" ? 18 : 32;
		const rowCount = layerRole === "sheer" ? 3 : 4;
		const group = new three.Group();
		group.name = straight ? "straight-curtain" : "curved-curtain";
		group.position.set(path.origin.x, 0, path.origin.z);
		group.userData.curtainTriangleCount = 2 * columns * (rowCount - 1) * 2;
		const material = new three.MeshStandardMaterial({
			side: three.DoubleSide,
			forceSinglePass: true
		});
		const panels = [-1, 1].map((side) => {
			const { geometry, positions, uv } = buildFabricGeometry(columns, rowCount);
			const mesh = new three.Mesh(geometry, material);
			mesh.name = group.name + (side === -1 ? "-left" : "-right");
			mesh.receiveShadow = true;
			group.add(mesh);
			return {
				geometry,
				positions,
				uv,
				side,
				foldSamples: []
			};
		});
		const railDimensions = rail && straight ? resolveStraightRailDimensions(railStyle, railHeight, railThickness) : void 0;
		const trackMesh = railDimensions ? createStraightCurtainRail(path, railStyle, railDimensions) : rail ? buildCurvedRail(path) : void 0;
		if (trackMesh) {
			trackMesh.name = group.name + "-rail";
			group.userData.curtainRailStyle = straight ? railStyle : "curved";
			group.userData.curtainRailThickness = railDimensions?.width ?? 2 * curvedRailRadius;
			group.userData.curtainRailLength = trackLength;
			const mountingDistance = straight ? readCurtainWallOffset(wallOffset) : void 0;
			if (mountingDistance !== void 0) group.userData.curtainRailWallDistance = Math.abs(mountingDistance);
			group.add(trackMesh);
		}
		const hardware = railDimensions && trackMesh ? createStraightRailHardware(path, trackMesh.material, railStyle, railDimensions, wallOffset) : void 0;
		if (hardware) {
			group.add(hardware.glides);
			if (hardware.brackets) group.add(hardware.brackets);
		}
		const maxFoldDepth = Number.isFinite(path.minimumRadius) ? path.minimumRadius * .25 : Math.min(.18, trackLength / 4);
		const depthLimit = clamp(Number.isFinite(foldDepth) ? foldDepth : .052, 0, maxFoldDepth);
		let disposed = false;
		let currentFold;
		function setFabric(next = {}) {
			if (disposed) return;
			material.map = next.texture ?? null;
			material.color.set(next.color ?? 16777215);
			material.roughness = next.roughness ?? .97;
			material.opacity = clamp(next.opacity ?? 1, 0, 1);
			material.transparent = material.opacity < 1;
			material.depthWrite = !material.transparent;
			material.alphaTest = material.map ? material.transparent ? .025 : .3 : 0;
			material.needsUpdate = true;
		}
		function update(next) {
			if (disposed || ![
				next.opening,
				next.width,
				next.height,
				next.mount
			].every(Number.isFinite)) return;
			const opening = clamp(next.opening, 0, 1);
			const width = clamp(next.width, .05, trackLength);
			const mount = Math.max(0, next.mount);
			const height = clamp(next.height, 0, mount);
			group.position.y = mount;
			group.userData.opening = opening;
			const half = width / 2;
			const parked = Number.isFinite(parkedWidth) ? clamp(parkedWidth, .001, half * .45) : half * .24;
			const seam = 1 - three.MathUtils.smoothstep(opening, 0, .06);
			const lap = Math.min(.006, half * .025) * seam;
			const span = three.MathUtils.lerp(half, parked, opening) + lap;
			const fold = next.fold ?? "wave";
			if (fold !== currentFold) {
				for (const panel of panels) panel.foldSamples = sampleFold(fold, panel.side, columns, rowCount, panel.uv);
				currentFold = fold;
			}
			const gathered = 1 + .2 * opening;
			const hemLift = Math.min(straight ? .008 : .014, height * .02);
			for (const [panelIndex, { geometry, positions, side, foldSamples }] of panels.entries()) {
				for (let vertex = 0; vertex < foldSamples.length; vertex++) {
					const { fraction, drop, ripple, depth, bow } = foldSamples[vertex];
					const edgeBias = side * .002 * seam * three.MathUtils.smoothstep(fraction, .88, 1);
					const radial = clamp(depth * gathered + bow, -1, 1) * depthLimit + edgeBias;
					const { x, z } = path.sample(trackLength / 2 + side * (half - span * fraction), radial);
					positions.setXYZ(vertex, x, (-height + hemLift * ripple) * drop, z);
				}
				hardware?.updateGlides(panelIndex, half, span, columns, (column, target) => {
					const top = column * rowCount + rowCount - 1;
					target.set(positions.getX(top), positions.getY(top), positions.getZ(top));
				});
				positions.needsUpdate = true;
				geometry.computeVertexNormals();
				geometry.computeBoundingBox();
				geometry.computeBoundingSphere();
			}
		}
		function dispose() {
			if (disposed) return;
			disposed = true;
			group.removeFromParent();
			for (const { geometry } of panels) geometry.dispose();
			material.dispose();
			hardware?.dispose();
			trackMesh?.geometry.dispose();
			trackMesh?.material.dispose();
			group.clear();
		}
		setFabric(fabric);
		update(state);
		return {
			group,
			update,
			setFabric,
			dispose
		};
	}
	//#endregion
	exports.createTrackCurtain = createTrackCurtain;
	return exports;
})({}, THREE);
